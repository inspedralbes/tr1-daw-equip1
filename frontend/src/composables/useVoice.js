import { ref } from 'vue';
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
    let posicionLocal = null;
    let escuchandoGesto = false;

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

    return {
        microfonoActivo,
        activando,
        errorVoz,
        conexionesActivas,
        vocesRecibidas,
        actualizarPosicionLocal,
    };
}
