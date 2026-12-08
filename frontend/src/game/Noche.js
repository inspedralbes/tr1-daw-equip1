// La noche: un rectángulo oscuro encima del mapa y la luz de las farolas.
import * as Phaser from 'phaser';
import { PROFUNDIDAD_NOCHE, PROFUNDIDAD_LUCES } from './constantes.js';
import { obtenerPropiedades } from './tiled.js';

const COLOR_NOCHE = 0x0e1230; // azul muy oscuro
const OSCURIDAD = 0.72; // de 0 (transparente) a 1 (opaco)
const BRILLO_DE_LAS_LUCES = 0.45;
const RADIO_POR_DEFECTO = 48;

export class Noche {
    // Se llama desde preload()
    static cargar(escena) {
        escena.load.image('luz', 'objetos/luz_farola.png');
    }
    // Se llama desde create(). Empieza de día, con todo escondido.
    constructor(escena, mapa) {
        // La transparencia la pone ponerOscuridad()
        this.capaOscura = escena.add.rectangle(0, 0, mapa.ancho, mapa.alto, COLOR_NOCHE, 1);
        this.capaOscura.setOrigin(0, 0);
        this.capaOscura.setDepth(PROFUNDIDAD_NOCHE);
        this.capaOscura.setVisible(false);

        // Una luz por cada punto de la capa "luces"
        this.luces = [];
        for (const punto of mapa.puntosDeLuz) {
            const propiedades = obtenerPropiedades(punto);
            let radio = RADIO_POR_DEFECTO;
            if (propiedades.radio) {
                radio = propiedades.radio;
            }

            const luz = escena.add.image(punto.x, punto.y, 'luz');
            luz.setDisplaySize(radio * 2, radio * 2);
            // ADD suma el color de la luz al de debajo, y así ilumina la zona oscura
            luz.setBlendMode(Phaser.BlendModes.ADD);
            luz.setAlpha(BRILLO_DE_LAS_LUCES);
            luz.setDepth(PROFUNDIDAD_LUCES);
            luz.setVisible(false);
            this.luces.push(luz);
        }
    }
    esDeNoche() {
        return this.capaOscura.visible;
    }

    // Enseña la noche (true) o la esconde (false)
    ponerNoche(esDeNoche) {
        if (esDeNoche) {
            this.ponerOscuridad(1);
        } else {
            this.ponerOscuridad(0);
        }
    }

    // Oscuridad de 0 (de día) a 1 (noche cerrada). Los valores de en medio son el atardecer.
    ponerOscuridad(nivel) {
        const seVe = nivel > 0;
        this.capaOscura.setVisible(seVe);
        this.capaOscura.setAlpha(OSCURIDAD * nivel);
        for (const luz of this.luces) {
            luz.setVisible(seVe);
            luz.setAlpha(BRILLO_DE_LAS_LUCES * nivel);
        }
    }
}