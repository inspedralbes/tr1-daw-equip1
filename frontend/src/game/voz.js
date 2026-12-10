import { DISTANCIA_VOZ_MAXIMA, DISTANCIA_VOZ_NORMAL } from './constantes.js';

export function puedeTransmitirVoz(origenMuerto, destinoMuerto) {
    return !origenMuerto || destinoMuerto;
}

export function calcularGananciaVoz(distancia) {
    if (!Number.isFinite(distancia) || distancia < 0 || distancia >= DISTANCIA_VOZ_MAXIMA) {
        return 0;
    }
    if (distancia <= DISTANCIA_VOZ_NORMAL) {
        return 1;
    }


    const proporcion = (
        (DISTANCIA_VOZ_MAXIMA - distancia) /
        (DISTANCIA_VOZ_MAXIMA - DISTANCIA_VOZ_NORMAL)
    );
    return proporcion ** 1.5;
}
