import { onBeforeUnmount, ref, watch } from 'vue';
import { socket } from '@/socket';
import { calcularGananciaVoz, puedeTransmitirVoz } from '@/game/voz.js';
import { aplicarSalidaAudio, restriccionDispositivo, useMediaStore } from '@/stores/media';

const MSG_AUTOPLAY_BLOQUEADO = "El navegador ha blocat la reproducció d'àudio. Interactua amb el joc per sentir la resta.";
const INTERVALO_GANANCIAS_MS = 150;
// Detector de quién habla
const INTERVALO_HABLANDO_MS = 100;
const UMBRAL_HABLANDO = 0.025; // volumen (RMS de 0 a 1) a partir del cual se cuenta como voz
const MS_SIGUE_HABLANDO = 350; // tras callarse, el altavoz sigue encendido un momento para que no parpadee entre palabras
const REINTENTO_OFERTA_MS = 4000;
const MAX_REINTENTOS_OFERTA = 3;
const RESTRICCIONES_VIDEO = {
    width: { ideal: 640, max: 640 },
    height: { ideal: 360, max: 360 },
    frameRate: { ideal: 15, max: 15 },
};

function describirError(error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        return "No s'ha concedit permís per fer servir el micròfon.";
    }
    if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        return "No s'ha trobat cap micròfon.";
    }
    if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
        return "El micròfon no està disponible o l'està fent servir una altra aplicació.";
    }
    return error?.message || "No s'ha pogut iniciar la veu.";
}

export function useVoice(
    miId,
    jugadoresRemotos,
    esDeNoche,
    posicionInicialDeCasa = null,
    estoyMuerto = ref(false),
) {
    const media = useMediaStore();
    const microfonoActivo = ref(false);
    const activando = ref(false);
    const errorVoz = ref('');
    const conexionesActivas = ref(0);
    const vocesRecibidas = ref(0);
    const errorCamara = ref('');
    const videoVisible = ref(false);
    const videoLocal = ref(null);
    const videosRemotos = ref({});
    const hablando = ref([]); // ids de los jugadores que están hablando ahora
    const pares = new Map();
    let streamLocal = null;
    let streamVideo = null;
    let terminado = false;
    let faseNoche = false;
    let posicionLocal = null;
    let escuchandoGesto = false;
    let servidoresIce = null;
    let solicitudServidoresIce = null;
    let intervaloGanancias = null;

    function obtenerServidoresIce() {
        if (servidoresIce !== null) return Promise.resolve(servidoresIce);
        if (solicitudServidoresIce !== null) return solicitudServidoresIce;

        solicitudServidoresIce = new Promise((resolve, reject) => {
            if (!socket.connected) {
                reject(new Error("No hi ha connexió amb el servidor per obtenir la configuració ICE."));
                return;
            }

            socket.timeout(5000).emit('voice:ice-servers', (error, respuesta) => {
                if (error) {
                    reject(new Error("El servidor no ha respost a la sol·licitud de configuració ICE."));
                    return;
                }
                if (respuesta?.error) {
                    reject(new Error(respuesta.mensaje || "El servidor no ha pogut configurar STUN/TURN."));
                    return;
                }
                if (!Array.isArray(respuesta?.iceServers)) {
                    reject(new Error("El servidor ha retornat una configuració ICE no vàlida."));
                    return;
                }
                servidoresIce = respuesta.iceServers;
                resolve(servidoresIce);
            });
        }).catch((error) => {
            solicitudServidoresIce = null;
            throw error;
        });

        return solicitudServidoresIce;
    }

    function actualizarVocesRecibidas() {
        vocesRecibidas.value = [...pares.values()]
            .filter(({ pistaRemota }) => pistaRemota && !pistaRemota.muted && pistaRemota.readyState === 'live')
            .length;
    }

    function dejarDeEscucharGesto() {
        if (!escuchandoGesto) return;
        window.removeEventListener('pointerdown', reanudarAudio);
        window.removeEventListener('keydown', reanudarAudio);
        escuchandoGesto = false;
    }

    function reanudarAudio() {
        for (const par of pares.values()) {
            reproducirAudioRemoto(par);
        }
        void contextoNivel?.resume();
    }

    // ----- Quién está hablando -----
    // Un solo AudioContext para todos y un analizador por cada audio (el mío y el de cada jugador).
    // Cada 100 ms se mide el volumen y se actualiza "hablando" con los ids que superan el umbral.
    let contextoNivel = null;
    const analizadores = new Map(); // clave (id del jugador, o 'yo') -> { stream, fuente, analizador, datos }
    const ultimaVezHablando = new Map(); // id -> momento (ms) en que se le oyó por última vez
    let intervaloHablando = null;

    function analizadorDe(clave, stream) {
        const actual = analizadores.get(clave);
        if (actual && actual.stream === stream) return actual;
        quitarAnalizador(clave);
        if (typeof AudioContext === 'undefined') return null;
        if (contextoNivel === null) contextoNivel = new AudioContext();
        if (contextoNivel.state === 'suspended') void contextoNivel.resume();

        const fuente = contextoNivel.createMediaStreamSource(stream);
        const analizador = contextoNivel.createAnalyser();
        analizador.fftSize = 512;
        fuente.connect(analizador); // no se conecta a los altavoces: solo se mide
        const nuevo = { stream, fuente, analizador, datos: new Uint8Array(analizador.fftSize) };
        analizadores.set(clave, nuevo);
        return nuevo;
    }

    function quitarAnalizador(clave) {
        const actual = analizadores.get(clave);
        if (!actual) return;
        actual.fuente.disconnect();
        analizadores.delete(clave);
    }

    // Volumen (RMS) de 0 a 1 de lo que suena ahora en ese audio
    function volumenDe(nodo) {
        nodo.analizador.getByteTimeDomainData(nodo.datos);
        let suma = 0;
        for (const valor of nodo.datos) {
            const muestra = (valor - 128) / 128;
            suma += muestra * muestra;
        }
        return Math.sqrt(suma / nodo.datos.length);
    }

    function detectarQuienHabla() {
        const ahora = Date.now();

        // Los demás
        for (const [id, par] of pares) {
            if (!par.streamRemoto || par.pistaRemota?.readyState !== 'live') {
                quitarAnalizador(id);
                continue;
            }
            const nodo = analizadorDe(id, par.streamRemoto);
            if (nodo && volumenDe(nodo) > UMBRAL_HABLANDO) ultimaVezHablando.set(id, ahora);
        }
        for (const clave of analizadores.keys()) {
            if (clave !== 'yo' && !pares.has(clave)) quitarAnalizador(clave);
        }

        // Yo: solo si mi micrófono está encendido (de noche se apaga)
        const miPista = streamLocal?.getAudioTracks()[0];
        if (miPista && miPista.enabled && miPista.readyState === 'live' && miId.value) {
            const nodo = analizadorDe('yo', streamLocal);
            if (nodo && volumenDe(nodo) > UMBRAL_HABLANDO) ultimaVezHablando.set(miId.value, ahora);
        } else {
            quitarAnalizador('yo');
        }

        const ids = [];
        for (const [id, momento] of ultimaVezHablando) {
            if (ahora - momento <= MS_SIGUE_HABLANDO) ids.push(id);
            else ultimaVezHablando.delete(id);
        }
        ids.sort();
        // Solo se cambia la lista si es distinta, para no avisar a Phaser 10 veces por segundo
        if (ids.join(',') !== hablando.value.join(',')) {
            hablando.value = ids;
        }
    }

    function escucharGestoParaAudio() {
        if (escuchandoGesto) return;
        window.addEventListener('pointerdown', reanudarAudio);
        window.addEventListener('keydown', reanudarAudio);
        escuchandoGesto = true;
    }

    function obtenerPosicionRemota(id) {
        const jugadorRemoto = jugadoresRemotos.value[id];
        if (Number.isFinite(jugadorRemoto?.x) && Number.isFinite(jugadorRemoto?.y)) {
            return { x: jugadorRemoto.x, y: jugadorRemoto.y };
        }

        return typeof posicionInicialDeCasa === 'function'
            ? posicionInicialDeCasa(jugadorRemoto?.casa)
            : null;
    }

    function calcularGanancia(id) {
        if (posicionLocal === null) return 0;
        const posicionRemota = obtenerPosicionRemota(id);
        if (!Number.isFinite(posicionRemota?.x) || !Number.isFinite(posicionRemota?.y)) return 0;
        const distancia = Math.hypot(
            posicionLocal.x - posicionRemota.x,
            posicionLocal.y - posicionRemota.y,
        );
        return calcularGananciaVoz(distancia);
    }

    function reemplazarPistaAudio(par) {
        if (!par.transceptor) return Promise.resolve();
        const jugadorRemoto = jugadoresRemotos.value[par.id];
        const pista = streamLocal?.getAudioTracks()[0] ?? null;
        const pistaPermitida = jugadorRemoto && puedeTransmitirVoz(
            estoyMuerto.value,
            jugadorRemoto.muerto === true,
        ) ? pista : null;
        if (par.transceptor.sender.track === pistaPermitida) return Promise.resolve();
        return par.transceptor.sender.replaceTrack(pistaPermitida);
    }

    function actualizarPistasAudio() {
        for (const par of pares.values()) {
            par.trackLista = reemplazarPistaAudio(par);
            void par.trackLista.catch((error) => {
                errorVoz.value = describirError(error);
            });
        }
    }

    function actualizarGanancias() {
        for (const [id, par] of pares) {
            if (par.audio) {
                const jugadorRemoto = jugadoresRemotos.value[id];
                par.audio.muted = !jugadorRemoto || !puedeTransmitirVoz(
                    jugadorRemoto.muerto === true,
                    estoyMuerto.value,
                );
                const ganancia = calcularGanancia(id);
                if (par.audio.volume !== ganancia) {
                    par.audio.volume = ganancia;
                }
            }
        }
    }

    function conectarAudioRemoto(par) {
        if (!par.streamRemoto || par.audio) return;

        const audio = new Audio();
        audio.autoplay = true;
        audio.playsInline = true;
        audio.srcObject = par.streamRemoto;
        par.audio = audio;
        void aplicarSalidaAudio(audio, media.altavoz);
        actualizarGanancias();
        reproducirAudioRemoto(par);
    }

    function reproducirAudioRemoto(par) {
        if (!par.audio || !par.audio.paused) return;
        const reproduccion = par.audio.play();
        if (!reproduccion) return;
        reproduccion.then(() => {
            if (errorVoz.value === MSG_AUTOPLAY_BLOQUEADO) {
                errorVoz.value = '';
            }
            // Solo dejamos de escuchar el gesto si ya no queda ningún audio pausado.
            const quedanPausados = [...pares.values()].some((p) => p.audio && p.audio.paused);
            if (!quedanPausados) dejarDeEscucharGesto();
        }).catch((error) => {
            if (error?.name === 'NotAllowedError') {
                errorVoz.value = MSG_AUTOPLAY_BLOQUEADO;
                escucharGestoParaAudio();
                return;
            }
            errorVoz.value = describirError(error);
        });
    }

    function actualizarPosicionLocal(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        posicionLocal = { x, y };
        actualizarGanancias();
    }

    function actualizarConexiones() {
        conexionesActivas.value = [...pares.values()]
            .filter(({ pc }) => pc.connectionState === 'connected')
            .length;
    }

    function emitirErrorConexion() {
        if (import.meta.env.DEV) {
            console.warn("No s'ha pogut connectar l'àudio. Comprova la connexió i la configuració STUN/TURN.");
        }
    }

    function actualizarSilencioNoche() {
        const silenciado = Boolean(esDeNoche.value || faseNoche);
        for (const pista of streamLocal?.getAudioTracks() ?? []) {
            pista.enabled = !silenciado;
        }
    }

    function crearPar(id) {
        if (pares.has(id)) return pares.get(id);
        if (typeof miId.value !== 'string') return null;
        if (typeof RTCPeerConnection === 'undefined') {
            errorVoz.value = 'Aquest navegador no és compatible amb WebRTC.';
            return null;
        }

        let pc;
        try {
            pc = new RTCPeerConnection({ iceServers: servidoresIce ?? [] });
        } catch (error) {
            errorVoz.value = describirError(error);
            return null;
        }

        const esIniciador = miId.value.localeCompare(id) < 0;
        let transceptor = null;
        let transceptorVideo = null;
        if (esIniciador) {
            try {
                transceptor = pc.addTransceiver('audio', { direction: 'sendrecv' });
                transceptorVideo = pc.addTransceiver('video', { direction: 'sendrecv' });
            } catch (error) {
                pc.close();
                errorVoz.value = describirError(error);
                return null;
            }
        }

        const par = {
            id,
            pc,
            transceptor,
            transceptorVideo,
            candidatosPendientes: [],
            streamRemoto: null,
            pistaRemota: null,
            transceptorPistaRemota: null,
            audio: null,
            ofertaIniciada: false,
            temporizadorOferta: null,
            audioReofertaIniciada: false,
            audioReofertaPendiente: false,
        };
        pares.set(id, par);

        pc.onicecandidate = (evento) => {
            if (evento.candidate) {
                socket.emit('voice:ice-candidate', {
                    to: id,
                    candidate: evento.candidate.toJSON(),
                });
            }
        };

        pc.ontrack = (evento) => {
            if (evento.track.kind === 'video') {
                videosRemotos.value = {
                    ...videosRemotos.value,
                    [id]: new MediaStream([evento.track]),
                };
                return;
            }
            par.pistaRemota = evento.track;
            par.transceptorPistaRemota = evento.transceiver;
            evento.track.onmute = actualizarVocesRecibidas;
            evento.track.onunmute = actualizarVocesRecibidas;
            evento.track.onended = actualizarVocesRecibidas;
            par.streamRemoto = evento.streams[0] ?? new MediaStream([evento.track]);
            actualizarVocesRecibidas();
            conectarAudioRemoto(par);
        };

        pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'failed') {
                emitirErrorConexion();
            }
            actualizarConexiones();
        };

        par.trackLista = reemplazarPistaAudio(par);

        par.trackVideoLista = streamVideo && transceptorVideo
            ? transceptorVideo.sender.replaceTrack(streamVideo.getVideoTracks()[0] ?? null)
            : Promise.resolve();

        if (esIniciador) {
            void iniciarOferta(par);
        }

        return par;
    }

    function programarReintentoOferta(par, intento) {
        clearTimeout(par.temporizadorOferta);
        par.temporizadorOferta = setTimeout(() => {
            if (terminado || pares.get(par.id) !== par) return;
            // Si ya hay respuesta, la señalización vuelve a 'stable' y no hay nada que reintentar.
            if (par.pc.signalingState !== 'have-local-offer') return;
            if (intento >= MAX_REINTENTOS_OFERTA) return;
            void iniciarOferta(par, intento + 1);
        }, REINTENTO_OFERTA_MS);
    }

    async function iniciarOferta(par, intento = 0) {
        if (terminado || pares.get(par.id) !== par) return;
        if (intento === 0 && par.ofertaIniciada) return;
        par.ofertaIniciada = true;
        try {
            await par.trackLista;
            await par.trackVideoLista;
            if (terminado || pares.get(par.id) !== par) return;

            // En los reintentos se reinicia ICE: los candidatos enviados antes
            // pudieron perderse si el otro lado aún no escuchaba.
            const oferta = await par.pc.createOffer(intento > 0 ? { iceRestart: true } : undefined);
            await par.pc.setLocalDescription(oferta);
            socket.emit('voice:offer', {
                to: par.id,
                description: {
                    type: par.pc.localDescription.type,
                    sdp: par.pc.localDescription.sdp,
                },
            });
            programarReintentoOferta(par, intento);
        } catch (error) {
            errorVoz.value = describirError(error);
        }
    }

    function asegurarOfertaBidireccional(par) {
        if (
            !streamLocal ||
            miId.value.localeCompare(par.id) >= 0 ||
            par.audioReofertaIniciada ||
            !par.transceptor ||
            par.transceptor.currentDirection === 'sendrecv'
        ) {
            return;
        }
        if (par.pc.signalingState !== 'stable') {
            par.audioReofertaPendiente = true;
            return;
        }

        par.audioReofertaIniciada = true;
        par.audioReofertaPendiente = false;
        par.ofertaIniciada = false;
        void iniciarOferta(par);
    }

    async function aplicarCandidatosPendientes(par) {
        for (const candidato of par.candidatosPendientes.splice(0)) {
            await par.pc.addIceCandidate(candidato);
        }
    }

    async function recibirOferta({ from, description }) {
        if (typeof from !== 'string' || !description) return;
        try {
            await obtenerServidoresIce();
        } catch (error) {
            errorVoz.value = describirError(error);
            return;
        }
        const par = crearPar(from);
        if (!par) return;

        try {
            await par.pc.setRemoteDescription(description);
            const transceptores = par.pc.getTransceivers();
            par.transceptor = transceptores.find((transceptor) => (
                transceptor.receiver.track.kind === 'audio' && transceptor.mid !== null
            )) ?? transceptores.find((transceptor) => transceptor.receiver.track.kind === 'audio') ?? null;
            par.transceptorVideo = transceptores.find((transceptor) => (
                transceptor.receiver.track.kind === 'video' && transceptor.mid !== null
            )) ?? transceptores.find((transceptor) => transceptor.receiver.track.kind === 'video') ?? null;
            if (!par.transceptor || !par.transceptorVideo) {
                throw new Error("L'oferta de veu no inclou els transceptors d'àudio i vídeo.");
            }
            par.transceptor.direction = 'sendrecv';
            par.transceptorVideo.direction = 'sendrecv';
            par.trackLista = reemplazarPistaAudio(par);
            par.trackVideoLista = par.transceptorVideo.sender.replaceTrack(streamVideo?.getVideoTracks()[0] ?? null);
            await aplicarCandidatosPendientes(par);
            await par.trackLista;
            await par.trackVideoLista;
            const respuesta = await par.pc.createAnswer();
            await par.pc.setLocalDescription(respuesta);
            socket.emit('voice:answer', {
                to: from,
                description: {
                    type: par.pc.localDescription.type,
                    sdp: par.pc.localDescription.sdp,
                },
            });
        } catch (error) {
            errorVoz.value = describirError(error);
        }
    }

    async function recibirRespuesta({ from, description }) {
        const par = pares.get(from);
        if (!par || !description) return;
        // Respuestas duplicadas (por reintentos de oferta) se ignoran.
        if (par.pc.signalingState !== 'have-local-offer') return;

        clearTimeout(par.temporizadorOferta);
        try {
            await par.pc.setRemoteDescription(description);
            await aplicarCandidatosPendientes(par);
            if (par.audioReofertaPendiente) asegurarOfertaBidireccional(par);
        } catch (error) {
            errorVoz.value = describirError(error);
        }
    }

    async function recibirCandidato({ from, candidate }) {
        if (typeof from !== 'string' || !candidate) return;
        try {
            await obtenerServidoresIce();
        } catch (error) {
            errorVoz.value = describirError(error);
            return;
        }
        const par = crearPar(from);
        if (!par) return;

        try {
            if (par.pc.remoteDescription) {
                await par.pc.addIceCandidate(candidate);
            } else {
                par.candidatosPendientes.push(candidate);
            }
        } catch (error) {
            errorVoz.value = describirError(error);
        }
    }

    function alErrorSenal({ codigo } = {}) {
        errorVoz.value = codigo === 'senal-no-valida'
            ? 'El servidor ha rebutjat un senyal de veu no vàlid.'
            : 'S’ha produït un error en establir la veu.';
    }

    function sincronizarJugadores() {
        const idsActuales = new Set(Object.keys(jugadoresRemotos.value));
        for (const [id, par] of pares) {
            if (!idsActuales.has(id)) {
                destruirPar(par);
                pares.delete(id);
            }
        }

        if (miId.value) {
            void obtenerServidoresIce()
                .then(() => {
                    if (terminado || !miId.value) return;
                    for (const id of Object.keys(jugadoresRemotos.value)) {
                        crearPar(id);
                    }
                })
                .catch((error) => {
                    errorVoz.value = describirError(error);
                });
        }
        actualizarPistasAudio();
        actualizarGanancias();
        actualizarConexiones();
        actualizarVocesRecibidas();
    }

    async function encenderCamara() {
        if (streamVideo || estoyMuerto.value) return;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: restriccionDispositivo(media.camara, RESTRICCIONES_VIDEO),
            });
            if (terminado || !videoVisible.value || estoyMuerto.value) {
                stream.getTracks().forEach((pista) => pista.stop());
                return;
            }
            streamVideo = stream;
            videoLocal.value = stream;
            errorCamara.value = '';
            const pista = stream.getVideoTracks()[0] ?? null;
            await Promise.all([...pares.values()].map((par) => {
                if (!par.transceptorVideo) return Promise.resolve();
                par.trackVideoLista = par.transceptorVideo.sender.replaceTrack(pista);
                return par.trackVideoLista;
            }));
        } catch (error) {
            console.warn('No s’ha pogut activar la càmera:', error?.name);
            errorCamara.value = `No s’ha pogut enviar la càmera: ${describirError(error)}`;
        }
    }

    function apagarCamara() {
        streamVideo?.getTracks().forEach((pista) => pista.stop());
        streamVideo = null;
        videoLocal.value = null;
        for (const par of pares.values()) {
            if (!par.transceptorVideo) continue;
            par.trackVideoLista = par.transceptorVideo.sender.replaceTrack(null);
            void par.trackVideoLista.catch((error) => {
                console.warn('No se ha podido detener la cámara remota:', error?.name);
            });
        }
    }

    function alCambiarFase({ fase }) {
        faseNoche = fase === 'noche';
        actualizarSilencioNoche();

        if (fase === 'debate' || fase === 'votando') {
            videoVisible.value = true;
            void encenderCamara();
        } else {
            videoVisible.value = false;
            apagarCamara();
        }
    }

    function alHaberResultado() {
        videoVisible.value = false;
        apagarCamara();
    }

    async function activarVoz() {
        if (microfonoActivo.value || activando.value) return;
        errorVoz.value = '';
        activando.value = true;

        try {
            if (!navigator.mediaDevices?.getUserMedia) {
                throw new Error('El micròfon requereix HTTPS o accés des de localhost.');
            }
            streamLocal = await navigator.mediaDevices.getUserMedia({
                audio: restriccionDispositivo(media.microfono, {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                }),
            });
            if (terminado) {
                streamLocal.getTracks().forEach((pista) => pista.stop());
                streamLocal = null;
                return;
            }

            actualizarSilencioNoche();
            await Promise.all([...pares.values()].map((par) => {
                par.trackLista = reemplazarPistaAudio(par);
                return par.trackLista;
            }));
            if (terminado) return;
            microfonoActivo.value = true;
            sincronizarJugadores();
            for (const par of pares.values()) {
                conectarAudioRemoto(par);
                asegurarOfertaBidireccional(par);
            }
        } catch (error) {
            // Si falla el micrófono solo se pierde el envío: el usuario debe
            // poder seguir OYENDO a los demás, así que no tocamos el audio remoto.
            streamLocal?.getTracks().forEach((pista) => pista.stop());
            streamLocal = null;
            errorVoz.value = describirError(error);
        } finally {
            activando.value = false;
        }
    }

    function destruirPar(par) {
        clearTimeout(par.temporizadorOferta);
        const copia = { ...videosRemotos.value };
        delete copia[par.id];
        videosRemotos.value = copia;
        par.pc.onicecandidate = null;
        par.pc.ontrack = null;
        par.pc.onconnectionstatechange = null;
        if (par.pistaRemota) {
            par.pistaRemota.onmute = null;
            par.pistaRemota.onunmute = null;
            par.pistaRemota.onended = null;
        }
        par.audio?.pause();
        if (par.audio) par.audio.srcObject = null;
        par.pc.close();
    }

    // Cambiar el micrófono con la voz ya activa: nueva pista sin renegociar
    async function cambiarMicrofono() {
        if (!microfonoActivo.value || terminado) return;
        try {
            const nuevo = await navigator.mediaDevices.getUserMedia({
                audio: restriccionDispositivo(media.microfono, {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                }),
            });
            if (terminado) {
                nuevo.getTracks().forEach((pista) => pista.stop());
                return;
            }
            const anterior = streamLocal;
            streamLocal = nuevo;
            actualizarSilencioNoche();
            actualizarPistasAudio();
            anterior?.getTracks().forEach((pista) => pista.stop());
        } catch (error) {
            errorVoz.value = describirError(error);
        }
    }

    // Cambiar la cámara mientras se está emitiendo
    async function cambiarCamara() {
        if (!streamVideo || terminado) return;
        apagarCamara();
        if (videoVisible.value) await encenderCamara();
    }

    const pararVigilancia = [
        watch(() => media.altavoz, (id) => {
            for (const par of pares.values()) void aplicarSalidaAudio(par.audio, id);
        }),
        watch(() => media.microfono, () => void cambiarMicrofono()),
        watch(() => media.camara, () => void cambiarCamara()),
    ];

    function destruir() {
        terminado = true;
        pararVigilancia.forEach((parar) => parar());
        clearInterval(intervaloGanancias);
        intervaloGanancias = null;
        clearInterval(intervaloHablando);
        intervaloHablando = null;
        for (const clave of [...analizadores.keys()]) quitarAnalizador(clave);
        void contextoNivel?.close();
        contextoNivel = null;
        hablando.value = [];
        socket.off('voice:offer', recibirOferta);
        socket.off('voice:answer', recibirRespuesta);
        socket.off('voice:ice-candidate', recibirCandidato);
        socket.off('voice:error', alErrorSenal);
        socket.off('votacion:fase', alCambiarFase);
        socket.off('votacion:resultado', alHaberResultado);
        apagarCamara();
        for (const par of pares.values()) {
            destruirPar(par);
        }
        pares.clear();
        dejarDeEscucharGesto();
        streamLocal?.getTracks().forEach((pista) => pista.stop());
        streamLocal = null;
        microfonoActivo.value = false;
        conexionesActivas.value = 0;
        vocesRecibidas.value = 0;
    }

    // Útil para depurar: en la consola del que NO oye, llama a diagnostico().
    function diagnostico() {
        const info = [...pares.entries()].map(([id, par]) => ({
            id,
            volumen: par.audio?.volume,
            pausado: par.audio?.paused,
            pistaRemotaMuted: par.pistaRemota?.muted,
            conexion: par.pc.connectionState,
            ice: par.pc.iceConnectionState,
            senalizacion: par.pc.signalingState,
            miPistaEnviada: par.transceptor?.sender.track?.enabled ?? null,
            estadoMiPista: par.transceptor?.sender.track?.readyState ?? null,
            direccionPreferida: par.transceptor?.direction ?? null,
            direccionNegociada: par.transceptor?.currentDirection ?? null,
            transceptores: par.pc.getTransceivers()
                .map(({ receiver, direction, currentDirection }) => (
                    `${receiver.track.kind}:${direction}->${currentDirection}`
                ))
                .join(', '),
            direccionPistaRemota: par.transceptorPistaRemota?.currentDirection ?? null,
            posicionRemota: obtenerPosicionRemota(id),
            posicionLocal,
        }));
        console.table(info);
        return info;
    }

    socket.on('voice:offer', recibirOferta);
    socket.on('voice:answer', recibirRespuesta);
    socket.on('voice:ice-candidate', recibirCandidato);
    socket.on('voice:error', alErrorSenal);

    socket.on('votacion:fase', alCambiarFase);
    socket.on('votacion:resultado', alHaberResultado);

    // El volumen depende de posiciones que cambian por mutación o por eventos
    // que no disparan los watch, así que lo recalculamos periódicamente.
    intervaloGanancias = setInterval(actualizarGanancias, INTERVALO_GANANCIAS_MS);
    intervaloHablando = setInterval(detectarQuienHabla, INTERVALO_HABLANDO_MS);

    watch([miId, jugadoresRemotos], sincronizarJugadores, { immediate: true });
    watch(estoyMuerto, (muerto) => {
        actualizarPistasAudio();
        actualizarGanancias();
        if (muerto) apagarCamara();
    });
    watch(esDeNoche, actualizarSilencioNoche, { immediate: true });
    watch(miId, (id) => {
        if (id) void activarVoz();
    }, { immediate: true });
    onBeforeUnmount(destruir);

    return {
        microfonoActivo,
        activando,
        errorVoz,
        errorCamara,
        conexionesActivas,
        vocesRecibidas,
        actualizarPosicionLocal,
        videoVisible,
        videoLocal,
        videosRemotos,
        hablando,
        diagnostico,
    };
}