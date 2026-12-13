export function medirNivel(stream, alCanviar) {
    const ctx = new AudioContext();
    const font = ctx.createMediaStreamSource(stream);
    const analitzador = ctx.createAnalyser();
    analitzador.fftSize = 256;
    font.connect(analitzador);

    const dades = new Uint8Array(analitzador.fftSize);
    let ultim = -1;

    const interval = setInterval(() => {
        analitzador.getByteTimeDomainData(dades);
        let suma = 0;
        for (const v of dades) {
            const x = (v - 128) / 128;
            suma += x * x;
        }
        const volum = Math.sqrt(suma / dades.length);

        let nivell = 0;
        if (volum > 0.15) nivell = 3;
        else if (volum > 0.07) nivell = 2;
        else if (volum > 0.02) nivell = 1;

        if (nivell !== ultim) {
            ultim = nivell;
            alCanviar(nivell);
        }
    }, 100);

    return function aturar() {
        clearInterval(interval);
        ctx.close();
    };
}