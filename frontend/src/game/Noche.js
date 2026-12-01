// La noche: un rectángulo oscuro encima del mapa y la luz de las farolas.
import * as Phaser from 'phaser';
import { PROFUNDIDAD_NOCHE, PROFUNDIDAD_LUCES } from './constantes.js';
import { obtenerPropiedades } from './tiled.js';

const COLOR_NOCHE = 0x0e1230;        // azul muy oscuro
const OSCURIDAD = 0.72;              // de 0 (transparente) a 1 (opaco)
const BRILLO_DE_LAS_LUCES = 0.45;
const RADIO_POR_DEFECTO = 48;

export class Noche {
    // Se llama desde preload()
    static cargar(escena) {
        escena.load.image('luz', 'objetos/luz_farola.png');
    }
    // Se llama desde create(). Empieza de día, con todo escondido.
    constructor(escena, mapa) {
        this.capaOscura = escena.add.rectangle(0, 0, mapa.ancho, mapa.alto, COLOR_NOCHE, OSCURIDAD);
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

    // Pasa de día a noche o de noche a día
    // Enseña la noche (true) o la esconde (false)
    ponerNoche(esDeNoche) {
        this.capaOscura.setVisible(esDeNoche);
        for (const luz of this.luces) {
            luz.setVisible(esDeNoche);
        }
    }
}