// El mapa de Tiled: suelo, objetos, paredes, spawns y zonas.
import { CASAS, PROFUNDIDAD_SUELO, PROFUNDIDAD_DETALLES_SUELO } from './constantes.js';
import { obtenerPropiedades, nombreDeImagen } from './tiled.js';

export class Mapa {
    // Se llama desde preload()
    static cargar(escena) {
            escena.load.tilemapTiledJSON('pueblo', 'pueblo.tmj');
            escena.load.image('suelo_base', 'tilesets/suelo_base.png');
            escena.load.image('suelo_pintable', 'tilesets/suelo_pintable.png');

            // Las imágenes de los objetos están dentro del mapa.
            // Cuando el mapa se ha descargado, se cargan todas.
            escena.load.on('filecomplete-tilemapJSON-pueblo', (clave, tipo, datosDelMapa) => {
                for (const tileset of datosDelMapa.tilesets) {
                    // Solo las colecciones de imágenes tienen la lista "tiles"
                    if (tileset.tiles === undefined) {
                        continue;
                    }
                    for (const tile of tileset.tiles) {
                        if (tile.image) {
                            escena.load.image(nombreDeImagen(tile.image), tile.image);
                        }
                    }
                }
            });
        }
        // Se llama desde create()
    constructor(escena) {
            this.escena = escena;
            this.tilemap = escena.make.tilemap({ key: 'pueblo' });
            this.imagenesPorNombre = {}; // nombre del objeto en Tiled y su imagen

            this.crearSuelo();
            this.crearImagenes();
            this.crearParedes();

            // Capas de puntos y zonas que usan otros archivos
            this.spawns = this.tilemap.getObjectLayer('spawns').objects;
            this.zonas = this.tilemap.getObjectLayer('zonas').objects;
            this.puntosDeLuz = this.tilemap.getObjectLayer('luces').objects;
            this.puntosInteractuables = this.tilemap.getObjectLayer('interactuables').objects;

            this.ancho = this.tilemap.widthInPixels;
            this.alto = this.tilemap.heightInPixels;
        }
        // Capas de tiles: suelo y detalles del suelo
    crearSuelo() {
        // Primer nombre: el del tileset en Tiled. Segundo: la clave usada en load.image()
        const tilesetBase = this.tilemap.addTilesetImage('suelo_base', 'suelo_base');
        const tilesetPintable = this.tilemap.addTilesetImage('suelo_pintable', 'suelo_pintable');
        const tilesets = [tilesetBase, tilesetPintable];

        const capaSuelo = this.tilemap.createLayer('suelo', tilesets, 0, 0);
        capaSuelo.setDepth(PROFUNDIDAD_SUELO);

        const capaDetalles = this.tilemap.createLayer('detalles_suelo', tilesets, 0, 0);
        capaDetalles.setDepth(PROFUNDIDAD_DETALLES_SUELO);
    }

    // Imágenes de las capas "interior" y "objetos".
    crearImagenes() {
        //Cada imagen de Tiled tiene un número (gid). Guardamos qué nombre va con cada número.
        const nombrePorGid = {};
        for (const coleccion of this.tilemap.imageCollections) {
            for (const imagen of coleccion.images) {
                nombrePorGid[imagen.gid] = nombreDeImagen(imagen.image);
            }
        }

        for (const nombreDeCapa of['interior', 'objetos']) {
            const capa = this.tilemap.getObjectLayer(nombreDeCapa);
            for (const objeto of capa.objects) {
                const nombre = nombrePorGid[objeto.gid];
                if (!nombre) {
                    continue;
                }
                const imagen = this.escena.add.image(objeto.x, objeto.y, nombre);
                // Tiled coloca las imágenes por la esquina de abajo a la izquierda
                imagen.setOrigin(0, 1);
                imagen.setDepth(this.profundidadDe(objeto));
                this.imagenesPorNombre[objeto.name] = imagen;
            }
        }
    }

    // Usa la propiedad "profundidad" de Tiled. Si no la tiene, usa la y del objeto.
    profundidadDe(objeto) {
        const propiedades = obtenerPropiedades(objeto);
        if (propiedades.profundidad !== undefined) {
            return propiedades.profundidad;
        }
        return objeto.y;
    }

    // Cada forma de la capa "colisiones" es una pared invisible
    crearParedes() {
        this.paredes = this.escena.physics.add.staticGroup();

        for (const forma of this.tilemap.getObjectLayer('colisiones').objects) {
            let x = forma.x;
            let y = forma.y;
            let ancho = forma.width;
            let alto = forma.height;

            // La física Arcade no tiene elipses: se usa un rectángulo algo más pequeño
            if (forma.ellipse) {
                x = x + ancho * 0.12;
                y = y + alto * 0.15;
                ancho = ancho * 0.76;
                alto = alto * 0.7;
            }

            // Tiled da la esquina de arriba a la izquierda y Phaser pide el centro
            const pared = this.escena.add.zone(x + ancho / 2, y + alto / 2, ancho, alto);
            this.escena.physics.add.existing(pared, true); // true: no se mueve
            this.paredes.add(pared);
        }
    }

    // Punto de aparición de una casa: Class "spawn" con la propiedad jugador = número de casa
    spawnDeCasa(numeroDeCasa) {
        for (const punto of this.spawns) {
            const propiedades = obtenerPropiedades(punto);
            if (punto.type === 'spawn' && propiedades.jugador === numeroDeCasa) {
                return punto;
            }
        }
        console.warn('No hay spawn con jugador = ' + numeroDeCasa + ' en la capa "spawns"');
        return null;
    }

    zonaDeCasa(numeroDeCasa) {
        const nombreBuscado = 'casa_' + CASAS[numeroDeCasa];
        for (const zona of this.zonas) {
            if (zona.name === nombreBuscado) {
                return zona;
            }
        }
        return null;
    }

    // Punto de la cama de una casa: "cama_personaje1", "cama_personaje2"...
    camaDeCasa(numeroDeCasa) {
            const nombreBuscado = 'cama_' + CASAS[numeroDeCasa];
            for (const punto of this.spawns) {
                if (punto.name === nombreBuscado) {
                    return punto;
                }
            }
            return null;
        }
        // Punto de la plaza donde aparece un lobo de noche: Class "spawn" con la propiedad rol = lobo.
        // numeroDeLobo (0, 1...) elige el punto, para que cada lobo salga en uno distinto.
    puntoDeLobo(numeroDeLobo) {
        const puntos = [];
        for (const punto of this.spawns) {
            const propiedades = obtenerPropiedades(punto);
            if (punto.type === 'spawn' && propiedades.rol === 'lobo') {
                puntos.push(punto);
            }
        }
        // Si hay más lobos que puntos, se vuelve a empezar por el primero
        const posicion = numeroDeLobo % puntos.length;
        return puntos[posicion];
    }
}