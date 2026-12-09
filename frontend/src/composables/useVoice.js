import { onBeforeUnmount, ref, watch } from 'vue';
import { socket } from '@/socket';
import { calcularGananciaVoz } from '@/game/voz.js';

function describirError(error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        return 'No se ha concedido permiso para usar el micrófono.';
    }
    if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        return 'No se ha encontrado ningún micrófono.';
    }
    if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
        return 'El micrófono no está disponible o lo está usando otra aplicación.';
    }
    return error?.message || 'No se ha podido iniciar la voz.';
}

export function useVoice(miId, jugadoresRemotos, esDeNoche) {
    const microfonoActivo = ref(false);
    const activando = ref(false);
    const errorVoz = ref('');
    const conexionesActivas = ref(0);
    const vocesRecibidas = ref(0);
    const errorCamara = ref('');
    const videoVisible = ref(false);   
    const videoLocal = ref(null);      
    const videosRemotos = ref({});     
    const pares = new Map();
    let streamLocal = null;
    let streamVideo = null;            
    let terminado = false;
    let faseNoche = false;
    let posicionLocal = null;
    let escuchandoGesto = false;
    let servidoresIce = null;
    let solicitudServidoresIce = null;

    function obtenerServidoresIce() {
        if (servidoresIce !== null) return Promise.resolve(servidoresIce);
        if (solicitudServidoresIce !== null) return solicitudServidoresIce;

        solicitudServidoresIce = new Promise((resolve, reject) => {
            if (!socket.connected) {
                reject(new Error('No hay conexión con el servidor para obtener la configuración ICE.'));
                return;
            }

            socket.timeout(5000).emit('voice:ice-servers', (error, respuesta) => {
                if (error) {
                    reject(new Error('El servidor no respondió a la solicitud de configuración ICE.'));
                    return;
                }
                if (respuesta?.error) {
                    reject(new Error(respuesta.mensaje || 'El servidor no pudo configurar STUN/TURN.'));
                    return;
                }
                if (!Array.isArray(respuesta?.iceServers)) {
                    reject(new Error('El servidor devolvió una configuración ICE no válida.'));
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
    }

    function escucharGestoParaAudio() {
        if (escuchandoGesto) return;
        window.addEventListener('pointerdown', reanudarAudio);
        window.addEventListener('keydown', reanudarAudio);
        escuchandoGesto = true;
    }

    function calcularGanancia(id) {
        const jugadorRemoto = jugadoresRemotos.value[id];
        if (
            posicionLocal === null ||
            typeof jugadorRemoto?.x !== 'number' ||
            typeof jugadorRemoto?.y !== 'number'
        ) {
            return 0;
        }

        const distancia = Math.hypot(
            posicionLocal.x - jugadorRemoto.x,
            posicionLocal.y - jugadorRemoto.y,
        );
        return calcularGananciaVoz(distancia);
    }

    function actualizarGanancias() {
        for (const [id, par] of pares) {
            if (par.audio) {
                par.audio.volume = calcularGanancia(id);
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
        actualizarGanancias();
        reproducirAudioRemoto(par);
    }

    function reproducirAudioRemoto(par) {
        if (!par.audio || !par.audio.paused) return;
        const reproduccion = par.audio.play();
        if (!reproduccion) return;
        reproduccion.then(() => {
            if (errorVoz.value === 'El navegador bloqueó la reproducción de audio. Interactúa con el juego para oír a los demás.') {
                errorVoz.value = '';
            }
            dejarDeEscucharGesto();
        }).catch((error) => {
            if (error?.name === 'NotAllowedError') {
                errorVoz.value = 'El navegador bloqueó la reproducción de audio. Interactúa con el juego para oír a los demás.';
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
        errorVoz.value = 'No se ha podido conectar el audio. Comprueba la conexión y la configuración STUN/TURN.';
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
            errorVoz.value = 'Este navegador no es compatible con WebRTC.';
            return null;
        }

        let pc;
        try {
            pc = new RTCPeerConnection({ iceServers: servidoresIce });
        } catch (error) {
            errorVoz.value = describirError(error);
            return null;
        }

        let transceptor;
        let transceptorVideo;
        try {
            transceptor = pc.addTransceiver('audio', { direction: 'sendrecv' });
            transceptorVideo = pc.addTransceiver('video', { direction: 'sendrecv' });
        } catch (error) {
            pc.close();
            errorVoz.value = describirError(error);
            return null;
        }

        const par = {
            id,
            pc,
            transceptor,
            transceptorVideo,
            candidatosPendientes: [],
            streamRemoto: null,
            pistaRemota: null,
            audio: null,
            ofertaIniciada: false,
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

        par.trackLista = streamLocal
            ? transceptor.sender.replaceTrack(streamLocal.getAudioTracks()[0] ?? null)
            : Promise.resolve();

        par.trackVideoLista = streamVideo
            ? transceptorVideo.sender.replaceTrack(streamVideo.getVideoTracks()[0] ?? null)
            : Promise.resolve();

        if (miId.value.localeCompare(id) < 0) {
            void iniciarOferta(par);
        }

        return par;
    }

    async function iniciarOferta(par) {
        if (par.ofertaIniciada || terminado) return;
        par.ofertaIniciada = true;
        try {
            await par.trackLista;
            await par.trackVideoLista;
            const oferta = await par.pc.createOffer();
            await par.pc.setLocalDescription(oferta);
            socket.emit('voice:offer', {
                to: par.id,
                description: {
                    type: par.pc.localDescription.type,
                    sdp: par.pc.localDescription.sdp,
                },
            });
        } catch (error) {
            errorVoz.value = describirError(error);
        }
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

        try {
            await par.pc.setRemoteDescription(description);
            await aplicarCandidatosPendientes(par);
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
            ? 'El servidor ha rechazado una señal de voz no válida.'
            : 'Ha ocurrido un error al establecer la voz.';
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
        actualizarGanancias();
        actualizarConexiones();
        actualizarVocesRecibidas();
    }

        async function encenderCamara() {
        if (streamVideo) return;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (terminado || !videoVisible.value) {
                stream.getTracks().forEach((pista) => pista.stop());
                return;
            }
            streamVideo = stream;
            videoLocal.value = stream;
            errorCamara.value = '';
            const pista = stream.getVideoTracks()[0] ?? null;
            await Promise.all([...pares.values()].map((par) => {
                par.trackVideoLista = par.transceptorVideo.sender.replaceTrack(pista);
                return par.trackVideoLista;
            }));
        } catch (error) {
            console.warn('No se ha podido activar la cámara:', error?.name);
            errorCamara.value = `No se ha podido enviar la cámara: ${describirError(error)}`;
        }
    }

    function apagarCamara() {
        streamVideo?.getTracks().forEach((pista) => pista.stop());
        streamVideo = null;
        videoLocal.value = null;
        for (const par of pares.values()) {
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
                throw new Error('El micrófono requiere HTTPS o acceder desde localhost.');
            }
            streamLocal = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });
            if (terminado) {
                streamLocal.getTracks().forEach((pista) => pista.stop());
                streamLocal = null;
                return;
            }

            actualizarSilencioNoche();
            const pistaLocal = streamLocal.getAudioTracks()[0] ?? null;
            await Promise.all([...pares.values()].map((par) => (
                par.transceptor.sender.replaceTrack(pistaLocal)
            )));
            if (terminado) return;
            microfonoActivo.value = true;
            sincronizarJugadores();
            for (const par of pares.values()) {
                conectarAudioRemoto(par);
            }
        } catch (error) {
            streamLocal?.getTracks().forEach((pista) => pista.stop());
            streamLocal = null;
            for (const par of pares.values()) {
                par.audio?.pause();
                if (par.audio) par.audio.srcObject = null;
                par.audio = null;
            }
            dejarDeEscucharGesto();
            errorVoz.value = describirError(error);
        } finally {
            activando.value = false;
        }
    }

    function destruirPar(par) {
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

    function destruir() {
        terminado = true;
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

    socket.on('voice:offer', recibirOferta);
    socket.on('voice:answer', recibirRespuesta);
    socket.on('voice:ice-candidate', recibirCandidato);
    socket.on('voice:error', alErrorSenal);

    socket.on('votacion:fase', alCambiarFase);
    socket.on('votacion:resultado', alHaberResultado);

    watch([miId, jugadoresRemotos], sincronizarJugadores, { immediate: true });
    watch(esDeNoche, actualizarSilencioNoche, { immediate: true });
    watch(miId, (id) => {
        if (id) void activarVoz();
    });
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
    };
}
