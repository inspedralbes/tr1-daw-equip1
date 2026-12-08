// Objetos que se usan con la tecla E: el tablón y el pozo.
// Cada uno tiene un contorno amarillo que parpadea y un icono que flota encima.
import * as Phaser from 'phaser';
import { PROFUNDIDAD_ICONOS } from './constantes.js';
import { obtenerPropiedades } from './tiled.js';

const COLOR_CONTORNO = { rojo: 255, verde: 232, azul: 140 };
const RADIO_POR_DEFECTO = 40;

export class Interactuables {
    // Se llama desde preload()
    static cargar(escena) {
        escena.load.image('icono_tablon', 'ui/icono_tablon.png');
        escena.load.image('icono_pozo', 'ui/icono_pozo.png');
    }
    // Se llama desde create(). Crea un objeto por cada punto de la capa "interactuables".
    constructor(escena, mapa) {
        this.escena = escena;
        this.lista = [];

        for (const punto of mapa.puntosInteractuables) {
            const propiedades = obtenerPropiedades(punto);
            const imagen = mapa.imagenesPorNombre[propiedades.objeto];
            if (!imagen) {
                console.warn('El interactuable "' + punto.name + '" apunta al objeto "' + propiedades.objeto + '", que no está en el mapa');
                continue;
            }

            let radio = RADIO_POR_DEFECTO;
            if (propiedades.radio) {
                radio = propiedades.radio;
            }

            const contorno = this.crearContorno(imagen);
            const icono = this.crearIcono(imagen, propiedades.icono);

            this.lista.push({
                x: punto.x,
                y: punto.y,
                radio: radio,                        // distancia a la que se puede usar
                tipo: propiedades.tipo,              // 'como_jugar' o 'pistas'
                textoBoton: propiedades.texto_boton, // texto del aviso, por ejemplo "Leer el tablón"
                contorno: contorno,
                parpadeo: this.hacerParpadear(contorno),
                icono: icono,
                estabaCerca: false,
            });
        }
    }

    // Imagen con solo el borde amarillo del objeto, colocada encima de él
    crearContorno(imagen) {
        const claveDelContorno = this.crearTexturaDeContorno(imagen.texture.key);
        // El contorno mide 1 píxel más por cada lado, por eso se mueve 1 píxel
        const contorno = this.escena.add.image(imagen.x - 1, imagen.y + 1, claveDelContorno);
        contorno.setOrigin(0, 1);
        contorno.setDepth(imagen.depth + 0.1);
        return contorno;
    }

    // Tween que cambia la transparencia del contorno de 0.25 a 0.85 y vuelve
    hacerParpadear(contorno) {
        return this.escena.tweens.add({
            targets: contorno,
            alpha: { from: 0.25, to: 0.85 },
            duration: 900,
            yoyo: true,     // vuelve al valor inicial
            repeat: -1,     // se repite siempre
            ease: 'Sine.easeInOut',
        });
    }
    // Icono encima del objeto, que sube y baja 4 píxeles
    crearIcono(imagen, claveDelIcono) {
        const centro = imagen.x + imagen.width / 2;
        const encima = imagen.y - imagen.height - 2;
        const icono = this.escena.add.image(centro, encima, claveDelIcono);
        icono.setOrigin(0.5, 1);
        icono.setDepth(PROFUNDIDAD_ICONOS);   // encima de la noche, para que se vea siempre

        this.escena.tweens.add({
            targets: icono, // a quien se aplica el tween
            y: encima - 4, // que propiedad y hasta qué valor
            duration: 700, // en cuánto tiempo (milisegundos)
            yoyo: true,    // Al llegar, vuelve al valor del principio, como un yoyó
            repeat: -1,    // Cuántas veces se repite. -1 es «siempre»
            ease: 'Sine.easeInOut', // La forma del cambio. 'Linear' va siempre a la misma velocidad; 'Sine.easeInOut' arranca y frena suave
        });
        return icono;
    }
    // Crea la textura del borde: pinta de amarillo cada píxel transparente que toca uno opaco.
    // Si ya existe, la reutiliza.
    crearTexturaDeContorno(claveDeLaImagen) {
        const claveDelContorno = claveDeLaImagen + '_contorno';
        if (this.escena.textures.exists(claveDelContorno)) {
            return claveDelContorno;
        }

        // Canvas 2 píxeles más grande con la imagen en el centro
        const original = this.escena.textures.get(claveDeLaImagen).getSourceImage();
        const ancho = original.width + 2;
        const alto = original.height + 2;
        const lienzo = document.createElement('canvas');
        lienzo.width = ancho;
        lienzo.height = alto;
        const pincel = lienzo.getContext('2d', { willReadFrequently: true });
        pincel.drawImage(original, 1, 1);

        // Cada píxel ocupa 4 números seguidos: rojo, verde, azul y alfa (transparencia)
        const pixeles = pincel.getImageData(0, 0, ancho, alto);
        const borde = pincel.createImageData(ancho, alto);

        function esSolido(x, y) {
            if (x < 0 || y < 0 || x >= ancho || y >= alto) {
                return false;
            }
            const alfa = pixeles.data[(y * ancho + x) * 4 + 3];
            return alfa > 200;   // las sombras semitransparentes no cuentan
        }

        for (let y = 0; y < alto; y++) {
            for (let x = 0; x < ancho; x++) {
                if (esSolido(x, y)) {
                    continue;
                }
                const tocaUnoSolido = esSolido(x - 1, y) || esSolido(x + 1, y) || esSolido(x, y - 1) || esSolido(x, y + 1);
                if (tocaUnoSolido) {
                    const posicion = (y * ancho + x) * 4;
                    borde.data[posicion] = COLOR_CONTORNO.rojo;
                    borde.data[posicion + 1] = COLOR_CONTORNO.verde;
                    borde.data[posicion + 2] = COLOR_CONTORNO.azul;
                    borde.data[posicion + 3] = 255;
                }
            }
        }

        // Se deja solo el borde en el canvas y se guarda como textura de Phaser
        pincel.clearRect(0, 0, ancho, alto);
        pincel.putImageData(borde, 0, 0);
        this.escena.textures.addCanvas(claveDelContorno, lienzo);
        return claveDelContorno;
    }
    // Devuelve el objeto que está a menos de su radio del punto (x, y), o null
    cercanoA(x, y) {
        for (const objeto of this.lista) {
            const distancia = Phaser.Math.Distance.Between(x, y, objeto.x, objeto.y);
            if (distancia <= objeto.radio) {
                return objeto;
            }
        }
        return null;
    }

    // El objeto cercano deja de parpadear y su icono se hace más grande.
    // Solo cambia algo cuando te acercas o te alejas.
    resaltar(cercano) {
        for (const objeto of this.lista) {
            // true si este objeto es el que tengo cerca, false si no
            const estaCerca = objeto === cercano;
            // Si no ha cambiado desde el frame anterior, no hay nada que hacer
            if (estaCerca === objeto.estabaCerca) {
                continue;
            }
            objeto.estabaCerca = estaCerca;

            if (estaCerca) {
                objeto.parpadeo.pause();
                objeto.contorno.setAlpha(1);
                objeto.icono.setScale(1.25);
            } else {
                objeto.parpadeo.resume();
                objeto.icono.setScale(1);
            }
        }
    }
}