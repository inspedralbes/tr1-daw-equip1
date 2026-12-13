// Sonidos del pueblo: pisadas de mi jugador, ambiente de día y de noche y el aullido al amanecer.
// Los archivos están en public/assets/sonidos/.

const RUTA_SONIDOS = "/assets/sonidos/";

const VOLUMEN_AMBIENTE = 0.35; // bajo, para que se oigan bien las voces
const VOLUMEN_PISADAS = 0.4;
const VOLUMEN_AULLIDO = 0.7;
const DURACION_CAMBIO_AMBIENTE = 2000; // ms que tarda un ambiente en dar paso al otro

// Cada cuántos ms suena un paso al andar. El lobo corre más.
const MS_ENTRE_PASOS_ALDEANO = 320;
const MS_ENTRE_PASOS_LOBO = 260;
const VARIACION_TONO_PASOS = 150; // cambio de tono al azar en cada paso, para que no suenen todos iguales

export class Sonidos {
    // Se llama desde preload()
    static cargar(escena) {
        const rutaAnterior = escena.load.path;
        escena.load.setPath(RUTA_SONIDOS);
        escena.load.audio("pisada-aldeano", "pisada-aldeano.mp3");
        escena.load.audio("pisada-lobo", "pisada-lobo.mp3");
        escena.load.audio("aullido", "aullido.mp3");
        // Phaser usa el primero que el navegador sepa reproducir: el ogg se repite sin hueco
        escena.load.audio("ambiente-dia", ["ambiente-dia.ogg", "ambiente-dia.mp3"]);
        escena.load.audio("ambiente-noche", ["ambiente-noche.ogg", "ambiente-noche.mp3"]);
        escena.load.setPath(rutaAnterior);
    }

    // Se llama desde create(). Los dos ambientes suenan siempre; solo cambia su volumen.
    constructor(escena) {
        this.escena = escena;
        this.esDeNoche = null; // todavía no se sabe
        this.proximoPaso = 0;
        this.pasoActual = null; // el paso que está sonando

        this.ambienteDia = escena.sound.add("ambiente-dia", { loop: true, volume: 0 });
        this.ambienteNoche = escena.sound.add("ambiente-noche", { loop: true, volume: 0 });
        this.ambienteDia.play();
        this.ambienteNoche.play();
    }

    // Cambia el ambiente poco a poco. Si se pasa de noche a día, aúlla el lobo.
    ponerMomento(esDeNoche) {
        if (esDeNoche === this.esDeNoche) {
            return;
        }
        const amanece = this.esDeNoche === true && !esDeNoche;
        this.esDeNoche = esDeNoche;

        this.escena.tweens.killTweensOf([this.ambienteDia, this.ambienteNoche]);
        this.escena.tweens.add({
            targets: this.ambienteDia,
            volume: esDeNoche ? 0 : VOLUMEN_AMBIENTE,
            duration: DURACION_CAMBIO_AMBIENTE,
        });
        this.escena.tweens.add({
            targets: this.ambienteNoche,
            volume: esDeNoche ? VOLUMEN_AMBIENTE : 0,
            duration: DURACION_CAMBIO_AMBIENTE,
        });

        if (amanece) {
            this.escena.sound.play("aullido", { volume: VOLUMEN_AULLIDO });
        }
    }

    // Se llama en cada frame. Si ando, suena un paso cada cierto tiempo.
    // Solo suena un paso a la vez: el nuevo corta al anterior, y al pararme se corta en seco.
    pisar(andando, forma) {
        if (!andando || forma === "fantasma") {
            // los fantasmas flotan: no hacen ruido
            this.pararPaso();
            this.proximoPaso = 0; // al volver a andar, el primer paso suena enseguida
            return;
        }
        const ahora = this.escena.time.now;
        if (ahora < this.proximoPaso) {
            return;
        }
        const esLobo = forma === "lobo";
        this.proximoPaso = ahora + (esLobo ? MS_ENTRE_PASOS_LOBO : MS_ENTRE_PASOS_ALDEANO);
        this.pararPaso();
        this.pasoActual = this.escena.sound.add(esLobo ? "pisada-lobo" : "pisada-aldeano", {
            volume: VOLUMEN_PISADAS,
            detune: (Math.random() * 2 - 1) * VARIACION_TONO_PASOS,
        });
        this.pasoActual.once("complete", () => this.pararPaso());
        this.pasoActual.play();
    }

    // Corta el paso que esté sonando y lo borra
    pararPaso() {
        if (this.pasoActual) {
            this.pasoActual.destroy();
            this.pasoActual = null;
        }
    }

    // Para los ambientes. Se llama al cerrar la escena.
    destruir() {
        this.pararPaso();
        this.escena.tweens.killTweensOf([this.ambienteDia, this.ambienteNoche]);
        this.ambienteDia.destroy();
        this.ambienteNoche.destroy();
    }
}
