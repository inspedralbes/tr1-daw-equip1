import { ref } from 'vue';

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
    let posicionLocal = null;

    function actualizarPosicionLocal(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        posicionLocal = { x, y };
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
