import { ref } from 'vue';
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

function obtenerServidoresIce() {
    const configuracion = import.meta.env.VITE_WEBRTC_ICE_SERVERS;
    if (!configuracion) {
        return [];
    }

    let servidores;
    try {
        servidores = JSON.parse(configuracion);
    } catch {
        throw new Error('VITE_WEBRTC_ICE_SERVERS debe contener una lista JSON válida.');
    }
    if (!Array.isArray(servidores)) {
        throw new Error('VITE_WEBRTC_ICE_SERVERS debe ser una lista JSON.');
    }
    return servidores;
}

export function useVoice(miId, jugadoresRemotos) {
    const microfonoActivo = ref(false);
    const activando = ref(false);
    const errorVoz = ref('');
    const conexionesActivas = ref(0);
    const vocesRecibidas = ref(0);
    const pares = new Map();
    let streamLocal = null;
    let posicionLocal = null;
    let escuchandoGesto = false;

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

    function crearPar(id) {
        if (pares.has(id)) return pares.get(id);
        if (typeof miId.value !== 'string') return null;
        if (typeof RTCPeerConnection === 'undefined') {
            errorVoz.value = 'Este navegador no es compatible con WebRTC.';
            return null;
        }

        let pc;
        try {
            pc = new RTCPeerConnection({ iceServers: obtenerServidoresIce() });
        } catch (error) {
            errorVoz.value = describirError(error);
            return null;
        }

        let transceptor;
        try {
            transceptor = pc.addTransceiver('audio', { direction: 'sendrecv' });
        } catch (error) {
            pc.close();
            errorVoz.value = describirError(error);
            return null;
        }

        const par = {
            id,
            pc,
            transceptor,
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

        return par;
    }

    function destruirPar(par) {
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

    return {
        microfonoActivo,
        activando,
        errorVoz,
        conexionesActivas,
        vocesRecibidas,
        actualizarPosicionLocal,
    };
}
