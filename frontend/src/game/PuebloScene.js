// Escena del pueblo. Crea las piezas del juego y controla a mi jugador.
// Controles: WASD o flechas para andar, E para usar (o atacar siendo lobo),
// N para pasar a la siguiente fase, M para morir y V para saltar a la votación (solo testers).
import * as Phaser from "phaser";
import { socket } from "../socket.js";
import {
    RUTA_ASSETS,
    CASAS,
    ZOOM,
    SEGUNDOS_DE_ATARDECER,
    ZOOM_EN_CAMA,
    DURACION_DEL_ZOOM,
    VELOCIDAD_ALDEANO,
    VELOCIDAD_LOBO,
    VELOCIDAD_FANTASMA,
    DISTANCIA_PARA_ATACAR,
    TRANSPARENCIA_FANTASMA,
    ALTURA_FLOTE_FANTASMA,
    DURACION_FLOTE_FANTASMA,
    PIES_ALDEANO,
    TAMANO_FRAME,
    ESTILO_NOMBRE,
    COLOR_MI_NOMBRE,
    COLOR_NOMBRE_LOBO,
} from "./constantes.js";
import { EVENTOS } from "./eventos.js";
import { estaDentroDeLaZona } from "./tiled.js";
import { Mapa } from "./Mapa.js";
import {
    cargarPersonajes,
    crearAnimaciones,
    ponerAspecto,
} from "./Personajes.js";
import { Interactuables } from "./Interactuables.js";
import { Noche } from "./Noche.js";
import {
    Multijugador,
    crearAltavoz,
    colocarAltavoz,
    pintarAltavoz,
} from "./Multijugador.js";
import { dialogoDelTablon } from './textos.js';
import { Votacion } from "./Votacion.js";

export class PuebloScene extends Phaser.Scene {
    constructor() {
        super("PuebloScene");
    }

    // Descarga los archivos del juego
    preload() {
        this.load.setPath(RUTA_ASSETS);
        Mapa.cargar(this);
        cargarPersonajes(this);
        Interactuables.cargar(this);
        Noche.cargar(this);
    }

    // Crea el mundo cuando ya está todo descargado
    create() {
        this.mapa = new Mapa(this);
        crearAnimaciones(this);
        this.interactuables = new Interactuables(this, this.mapa);
        this.noche = new Noche(this, this.mapa);
        this.multijugador = new Multijugador(this, this.mapa);
        this.votacion = new Votacion(this, this.mapa);

        // Estado de mi jugador
        this.jugador = null; // se crea cuando el servidor me da casa
        this.etiqueta = null; // mi nombre encima de la cabeza
        this.altavoz = null; // altavoz a la derecha de mi nombre: se ilumina cuando hablo
        this.estadoDelAltavoz = ""; // para repintarlo solo cuando cambia
        this.miCasa = null; // número de casa, de 0 a 7
        this.miRol = null; // 'lobo' o 'aldeano'. Lo dice el servidor la primera noche
        this.numeroDeLobo = -1; // si soy lobo: 0, 1... para saber en qué punto de la plaza salgo
        this.esDeNoche = false; // lo dice el servidor
        this.enCama = false;
        this.estoyMuerto = false; // los lobos me han matado: soy un fantasma
        this.flote = null; // si soy fantasma: { altura } que un tween sube y baja
        this.dialogoAbierto = false;
        this.momentoParaPoderReabrir = 0;
        this.diaActual = 1;
        this.zonaAnterior = null;
        this.avisoAnterior = null;

        this.prepararCamara();
        this.prepararTeclado();
        this.escucharAVue();

        // Aviso a Vue de que ya se puede conectar al servidor
        this.game.events.emit(EVENTOS.ESCENA_LISTA);
    }

    prepararCamara() {
        this.physics.world.setBounds(0, 0, this.mapa.ancho, this.mapa.alto);
        const camara = this.cameras.main;
        camara.setBounds(0, 0, this.mapa.ancho, this.mapa.alto); // la cámara no sale del mapa
        camara.setRoundPixels(true); // evita que los píxeles tiemblen
        this.ajustarZoom();

        // El juego ocupa toda la ventana: al cambiar su tamaño se recalcula el zoom
        this.scale.on("resize", this.ajustarZoom, this);
        const alCerrarEscena = () => {
            this.scale.off("resize", this.ajustarZoom, this);
            this.events.off("shutdown", alCerrarEscena);
            this.events.off("destroy", alCerrarEscena);
        };
        this.events.once("shutdown", alCerrarEscena);
        this.events.once("destroy", alCerrarEscena);
    }

    // Zoom que toca: el de constantes.js, o el de la cama si estoy en ella.
    // Si con ese zoom el mapa no llena la pantalla, usa uno mayor.
    calcularZoom() {
        const zoomParaElAncho = this.scale.width / this.mapa.ancho;
        const zoomParaElAlto = this.scale.height / this.mapa.alto;

        let zoom = ZOOM;
        if (this.enCama) {
            zoom = ZOOM_EN_CAMA;
        }
        if (zoomParaElAncho > zoom) {
            zoom = zoomParaElAncho;
        }
        if (zoomParaElAlto > zoom) {
            zoom = zoomParaElAlto;
        }
        return zoom;
    }

    // Pone el zoom de golpe (al empezar y al cambiar el tamaño de la ventana)
    ajustarZoom() {
        this.cameras.main.setZoom(this.calcularZoom());
    }

    // Acerca o aleja la cámara poco a poco (al ir a la cama o al salir de ella)
    cambiarZoomPocoAPoco() {
        this.cameras.main.zoomTo(this.calcularZoom(), DURACION_DEL_ZOOM);
    }

    // La cámara deja de seguirme y se coloca en el centro de mi casa
    enfocarMiCasa() {
        const casa = this.mapa.zonaDeCasa(this.miCasa);
        const centroX = casa.x + casa.width / 2;
        const centroY = casa.y + casa.height / 2;

        const camara = this.cameras.main;
        camara.stopFollow();
        camara.zoomEffect.reset(); // para el zoom poco a poco que pudiera estar a medias
        camara.setZoom(this.calcularZoom()); // primero el zoom
        camara.centerOn(centroX, centroY); // después el centro
    }

    prepararTeclado() {
        // Las teclas N y M son solo para testers (PhaserCanvas pone 'esTester' en el registry)
        const esTester = this.registry.get("esTester") === true;

        this.teclas = this.input.keyboard.addKeys(
            esTester
                ? "W,A,S,D,UP,DOWN,LEFT,RIGHT,E,N,M,V"
                : "W,A,S,D,UP,DOWN,LEFT,RIGHT,E",
        );

        this.teclas.E.on("down", () => {
            this.usarInteractuable();
        });

        if (!esTester) return;

        //'down' salta una vez cada vez que se pulsa la tecla
        // Tecla N: salta a la siguiente fase (solo testers)
        this.teclas.N.on("down", () => {
            if (!this.dialogoAbierto) {
                this.game.events.emit(EVENTOS.PEDIR_CAMBIO_NOCHE);
            }
        });

        // Tecla M: me muero sin esperar a los lobos (solo testers)
        this.teclas.M.on("down", () => {
            if (!this.estoyMuerto) {
                this.game.events.emit(EVENTOS.PEDIR_MORIR);
            }
        });

        // Tecla V: salta al momento de la votación
        this.teclas.V.on("down", () => socket.emit("prueba:votacion"));
    }

    // Mensajes que llegan desde Vue
    escucharAVue() {
        const alMorir = () => {
            this.estoyMuerto = true;
            this.aplicarMomento();
            // Ahora que soy fantasma, se vuelven a pintar los demás para ver a los otros fantasmas
            this.multijugador.sincronizar(this.multijugador.datos);
        };
        // Las funciones se guardan en variables para poder quitarlas con off()
        const alRecibirMiCasa = (datos) => {
            this.crearMiJugador(datos.casa, datos.nom, datos.personaje);
        };

        // Llega cada segundo desde el servidor: { segundos, duracion, esDeNoche, dia }
        const alRecibirTiempo = (datos) => {
            this.diaActual = datos.dia; // el pozo da la pista de este día
            this.noche.ponerOscuridad(this.calcularOscuridad(datos));
        };

        const alRecibirMiRol = (datos) => {
            this.miRol = datos.rol;
            this.numeroDeLobo = datos.numeroDeLobo;
            if (this.etiqueta !== null) {
                this.etiqueta.setColor(this.colorDeMiNombre());
            }
            this.aplicarMomento();
        };
        const alRecibirMomento = (datos) => {
            this.esDeNoche = datos.esDeNoche;
            this.aplicarMomento();
        };
        const alCerrarDialogo = () => {
            // Si la votación me ha fijado en la plaza, cerrar la ventana no me suelta
            this.dialogoAbierto = this.votacion.estoyFijo;
            // La E que cierra la ventana también llega aquí: durante 250 ms no se puede volver a abrir
            this.momentoParaPoderReabrir = this.time.now + 250;
        };

        this.game.events.on(EVENTOS.MI_CASA, alRecibirMiCasa);
        this.game.events.on(EVENTOS.MI_ROL, alRecibirMiRol);
        this.game.events.on(EVENTOS.MOMENTO, alRecibirMomento);
        this.game.events.on(EVENTOS.DIALOGO_CERRADO, alCerrarDialogo);
        this.game.events.on(EVENTOS.TIEMPO, alRecibirTiempo);
        this.game.events.on(EVENTOS.ESTOY_MUERTO, alMorir);

        // Al cerrar o destruir la escena se dejan de escuchar los mensajes.
        const alCerrarEscena = () => {
            this.game.events.off(EVENTOS.MI_CASA, alRecibirMiCasa);
            this.game.events.off(EVENTOS.MI_ROL, alRecibirMiRol);
            this.game.events.off(EVENTOS.MOMENTO, alRecibirMomento);
            this.game.events.off(EVENTOS.DIALOGO_CERRADO, alCerrarDialogo);
            this.game.events.off(EVENTOS.TIEMPO, alRecibirTiempo);
            this.game.events.off(EVENTOS.ESTOY_MUERTO, alMorir);
            this.multijugador.destruir();
            this.votacion.destruir();
            this.events.off("shutdown", alCerrarEscena);
            this.events.off("destroy", alCerrarEscena);
        };
        this.events.once("shutdown", alCerrarEscena);
        this.events.once("destroy", alCerrarEscena);
    }

    // Color de mi nombre: rojo si soy lobo, dorado si soy aldeano
    colorDeMiNombre() {
        if (this.miRol === "lobo") {
            return COLOR_NOMBRE_LOBO;
        }
        return COLOR_MI_NOMBRE;
    }

    // Crea mi personaje en la puerta de mi casa
    crearMiJugador(numeroDeCasa, nom, personajeElegido) {
        if (this.jugador !== null) {
            return;
        }
        this.miCasa = numeroDeCasa;
        const inicio = this.mapa.spawnDeCasa(numeroDeCasa);
        const personaje = personajeElegido || CASAS[numeroDeCasa];

        //Sprite con física para poder moverlo y que choque
        this.jugador = this.physics.add.sprite(
            inicio.x,
            inicio.y,
            personaje + "-Idle-D",
        );
        this.jugador.personaje = personaje;
        this.jugador.direccion = "abajo";
        this.jugador.forma = "aldeano";
        ponerAspecto(this.jugador, {
            forma: "aldeano",
            direccion: "abajo",
            andando: false,
            durmiendo: false,
        });
        this.jugador.setCollideWorldBounds(true); // no sale del mapa
        this.physics.add.collider(this.jugador, this.mapa.paredes);

        this.etiqueta = this.add.text(inicio.x, inicio.y, nom, ESTILO_NOMBRE);
        this.etiqueta.setColor(this.colorDeMiNombre());
        this.etiqueta.setOrigin(0.5, 1);
        this.etiqueta.setResolution(ZOOM_EN_CAMA); // se dibuja con más detalle para que con el zoom se vea nítido
        this.etiqueta.setScale(0.5); // letra grande reducida a la mitad: con el zoom queda fina
        this.altavoz = crearAltavoz(this);

        // 1: la cámara va pegada al jugador (con menos de 1 tiembla al moverse)
        this.cameras.main.startFollow(this.jugador, true, 1, 1);

        //Si he entrado de noche, voy directamente a la cama
        this.aplicarMomento();
        this.votacion.aplicarOrdenPendiente();
        this.votacion.aplicarPosicionPendiente();
    }

    // Se ejecuta unas 60 veces por segundo
    update() {
        if (this.jugador === null) {
            return;
        }

        // Se avisa antes de mover: en este momento la posición del sprite ya es la definitiva
        this.multijugador.detectarCambioLocal(this.jugador, this.enCama);

        this.moverMiJugador();
        this.actualizarMiAltavoz();
        this.comprobarInteractuables();
        this.comprobarZona();
    }

    moverMiJugador() {
        const jugador = this.jugador;
        this.etiqueta.setPosition(jugador.x, jugador.y - 28);

        // En la cama no se mueve
        if (this.enCama) {
            jugador.setDepth(jugador.y + 20);
            return;
        }

        // Teclas pulsadas: -1 izquierda o arriba, 1 derecha o abajo, 0 nada
        let x = 0;
        let y = 0;
        if (!this.dialogoAbierto) {
            if (this.teclas.A.isDown || this.teclas.LEFT.isDown) {
                x = -1;
            }
            if (this.teclas.D.isDown || this.teclas.RIGHT.isDown) {
                x = 1;
            }
            if (this.teclas.W.isDown || this.teclas.UP.isDown) {
                y = -1;
            }
            if (this.teclas.S.isDown || this.teclas.DOWN.isDown) {
                y = 1;
            }
        }

        // normalize() hace que en diagonal no vaya más rápido
        let rapidez = VELOCIDAD_ALDEANO;
        if (jugador.forma === "lobo") {
            rapidez = VELOCIDAD_LOBO;
        }
        if (this.estoyMuerto) {
            rapidez = VELOCIDAD_FANTASMA;
        }
        const velocidad = new Phaser.Math.Vector2(x, y);
        velocidad.normalize();
        velocidad.scale(rapidez);
        jugador.setVelocity(velocidad.x, velocidad.y);

        // Dirección a la que mira. Si está quieto, mantiene la última.
        const andando = x !== 0 || y !== 0;
        if (andando) {
            if (Math.abs(x) > Math.abs(y)) {
                if (x > 0) {
                    jugador.direccion = "derecha";
                } else {
                    jugador.direccion = "izquierda";
                }
            } else {
                if (y > 0) {
                    jugador.direccion = "abajo";
                } else {
                    jugador.direccion = "arriba";
                }
            }
        }

        ponerAspecto(jugador, {
            forma: jugador.forma,
            direccion: jugador.direccion,
            andando: andando,
            durmiendo: false,
        });

        // El fantasma flota: se dibuja unos píxeles por encima de sus pies
        if (this.flote !== null) {
            jugador.setOrigin(0.5, (PIES_ALDEANO + this.flote.altura) / TAMANO_FRAME);
        }

        // Más abajo en el mapa = se dibuja delante
        jugador.setDepth(jugador.y);

        // El nombre va encima de la cabeza
        this.etiqueta.setPosition(jugador.x, jugador.y - 34);
        this.etiqueta.setDepth(jugador.y + 1);
    }

    // Mi altavoz sigue a mi nombre: misma visibilidad, transparencia y profundidad.
    // Se ilumina cuando el detector de voz (useVoice) dice que estoy hablando.
    actualizarMiAltavoz() {
        const etiqueta = this.etiqueta;
        colocarAltavoz(this.altavoz, etiqueta, etiqueta.x, etiqueta.y);
        this.altavoz.setVisible(etiqueta.visible);
        this.altavoz.setAlpha(etiqueta.alpha);
        this.altavoz.setDepth(etiqueta.depth);

        const hablo = this.multijugador.hablando.has(socket.id);
        const color = this.colorDeMiNombre();
        const estado = hablo + color;
        if (estado !== this.estadoDelAltavoz) {
            this.estadoDelAltavoz = estado;
            pintarAltavoz(this.altavoz, hablo, color);
        }
    }

    // Resalta el tablón o el pozo si estoy cerca y avisa a Vue del texto del aviso
    comprobarInteractuables() {
        const cercano = this.interactuables.cercanoA(
            this.jugador.x,
            this.jugador.y,
        );
        this.interactuables.resaltar(cercano);

        let aviso = null;
        if (this.jugador.forma === "lobo") {
            // El lobo no usa el tablón ni el pozo: ataca casas
            const victima = this.victimaCercana();
            if (victima !== null) {
                aviso = "Ataca " + victima.nom;
            }
        } else {
            const puedoUsarlo =
                !this.dialogoAbierto && !this.enCama && !this.estoyMuerto;
            if (cercano !== null && puedoUsarlo) {
                aviso = cercano.textoBoton;
            }
        }
        // Solo se avisa cuando cambia
        if (aviso !== this.avisoAnterior) {
            this.avisoAnterior = aviso;
            this.game.events.emit(EVENTOS.AVISO_CERCANO, aviso);
        }
    }

    // Tecla E: abre la ventana del objeto que tengo cerca
    usarInteractuable() {
        if (this.jugador === null) {
            return;
        }
        if (this.estoyMuerto) {
            return; // los fantasmas ya no juegan
        }
        if (this.dialogoAbierto) {
            return;
        }
        if (this.time.now < this.momentoParaPoderReabrir) {
            return;
        }
        if (this.jugador.forma === "lobo") {
            this.atacar(); // el lobo no usa el tablón ni el pozo: ataca
            return;
        }

        const cercano = this.interactuables.cercanoA(
            this.jugador.x,
            this.jugador.y,
        );
        if (cercano === null) {
            return;
        }

        // El pozo: la pista la tiene el servidor, así que Vue se la pide. La ventana la abre Vue.
        if (cercano.tipo === 'pistas') {
            this.dialogoAbierto = true;
            this.jugador.setVelocity(0, 0);
            this.game.events.emit(EVENTOS.MIRAR_POZO);
            return;
        }

        let dialogo = null;
        if (cercano.tipo === 'como_jugar') {
            const numeroDeJugadores = this.multijugador.remotos.size + 1; // los demás y yo
            dialogo = dialogoDelTablon(numeroDeJugadores, this.calcularLobos(numeroDeJugadores));
        }
        
        if (dialogo === null) {
            return;
        }

        this.dialogoAbierto = true;
        this.jugador.setVelocity(0, 0);
        this.game.events.emit(EVENTOS.ABRIR_DIALOGO, dialogo);
    }

    // Si soy lobo y estoy junto a la cama de un aldeano vivo, devuelve sus datos.
    // Si no, devuelve null.
    victimaCercana() {
        for (const id in this.multijugador.datos) {
            const otro = this.multijugador.datos[id];
            // A los muertos y a los otros lobos no se les puede atacar
            if (otro.muerto || otro.forma === "lobo") {
                continue;
            }
            const cama = this.mapa.camaDeCasa(otro.casa);
            const distancia = Phaser.Math.Distance.Between(
                this.jugador.x,
                this.jugador.y,
                cama.x,
                cama.y,
            );
            if (distancia <= DISTANCIA_PARA_ATACAR) {
                return otro;
            }
        }
        return null;
    }

    // Tecla E siendo lobo: voto atacar al aldeano de la cama que tengo al lado
    atacar() {
        const victima = this.victimaCercana();
        if (victima === null) {
            return;
        }
        this.game.events.emit(EVENTOS.VOTAR_LOBO, victima.id);
    }

    // Un lobo por cada 4 jugadores, como mínimo 1
    calcularLobos(numeroDeJugadores) {
        let lobos = Math.floor(numeroDeJugadores / 4);
        if (lobos < 1) {
            lobos = 1;
        }
        return lobos;
    }

    // Mira en qué zona estoy y avisa a Vue cuando cambia
    comprobarZona() {
        let zonaActual = "exterior";
        for (const zona of this.mapa.zonas) {
            if (estaDentroDeLaZona(this.jugador.x, this.jugador.y, zona)) {
                zonaActual = zona.name;
            }
        }
        if (zonaActual !== this.zonaAnterior) {
            this.zonaAnterior = zonaActual;
            this.game.events.emit(EVENTOS.CAMBIO_ZONA, zonaActual);
        }
    }

    // Oscuridad del pueblo, de 0 a 1: de noche 1; de día 0, salvo en el atardecer,
    // que va subiendo de 0 a 1 en los últimos SEGUNDOS_DE_ATARDECER segundos.
    calcularOscuridad(tiempo) {
        if (tiempo.esDeNoche) {
            return 1;
        }
        if (tiempo.segundos > SEGUNDOS_DE_ATARDECER) {
            return 0;
        }
        return 1 - tiempo.segundos / SEGUNDOS_DE_ATARDECER;
    }

    // Pone el día o la noche que ha dicho el servidor y coloca a mi jugador:
    // de noche, el lobo va a la plaza y el aldeano a la cama; de día, todos a su puerta.
    aplicarMomento() {
        this.noche.ponerNoche(this.esDeNoche);
        // De noche no se ven los nombres de los demás
        this.multijugador.mostrarNombres(!this.esDeNoche);

        // Si todavía no tengo jugador, se hará al crearlo
        if (this.jugador === null) {
            return;
        }

        // Si estoy muerto, ni lobo ni cama: sigo como fantasma
        if (this.estoyMuerto) {
            this.convertirEnFantasma();
            return;
        }

        if (this.esDeNoche) {
            if (this.miRol === "lobo") {
                this.convertirEnLobo();
            } else {
                this.irALaCama();
            }
        } else {
            this.volverALaPuerta();
        }
    }

    // Me convierto en lobo y aparezco en la plaza
    convertirEnLobo() {
        const punto = this.mapa.puntoDeLobo(this.numeroDeLobo);
        this.enCama = false;
        this.jugador.body.enable = true;
        this.jugador.forma = "lobo";
        this.jugador.direccion = "abajo";
        // reset mueve a la vez el sprite y su caja de choque, y para la velocidad
        this.jugador.body.reset(punto.x, punto.y);
        ponerAspecto(this.jugador, {
            forma: "lobo",
            direccion: "abajo",
            andando: false,
            durmiendo: false,
        });
        this.etiqueta.setVisible(false);
        this.cameras.main.startFollow(this.jugador, true, 1, 1); // la cámara vuelve a seguirme
        this.cambiarZoomPocoAPoco();
        this.game.events.emit(EVENTOS.CAMBIO_FORMA, "lobo");
    }

    // Voy a mi cama a dormir y ya no me puedo mover hasta que se haga de día
    irALaCama() {
        const cama = this.mapa.camaDeCasa(this.miCasa);
        this.enCama = true;
        this.jugador.forma = "aldeano";
        this.jugador.direccion = "abajo";
        this.jugador.body.reset(cama.x, cama.y);
        // Se apaga la física para no chocar con la cama
        this.jugador.body.enable = false;
        ponerAspecto(this.jugador, {
            forma: "aldeano",
            direccion: "abajo",
            andando: false,
            durmiendo: true,
        });
        this.etiqueta.setVisible(false);
        this.enfocarMiCasa(); // la cámara se queda en mi casa
        this.game.events.emit(EVENTOS.CAMBIO_FORMA, "aldeano");
    }

    // Me han matado: sigo andando por el pueblo, medio transparente, pero ya no juego
    convertirEnFantasma() {
        this.enCama = false;
        this.jugador.body.enable = true;
        this.jugador.body.checkCollision.none = true; // los fantasmas atraviesan las paredes
        this.jugador.forma = "fantasma"; // usa las hojas de fantasma (cola en vez de piernas)
        ponerAspecto(this.jugador, {
            forma: "fantasma",
            direccion: this.jugador.direccion,
            andando: false,
            durmiendo: false,
        });
        this.jugador.setAlpha(TRANSPARENCIA_FANTASMA);
        this.etiqueta.setAlpha(TRANSPARENCIA_FANTASMA);

        // Un tween sube y baja el número this.flote.altura. moverMiJugador() lo usa para dibujarme más arriba.
        // Solo se crea una vez, aunque esta función se llame cada vez que cambia el momento del día.
        if (this.flote === null) {
            this.flote = { altura: 0 };
            this.tweens.add({
                targets: this.flote,
                altura: ALTURA_FLOTE_FANTASMA,
                duration: DURACION_FLOTE_FANTASMA,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut",
            });
        }
        this.etiqueta.setVisible(!this.esDeNoche);
        this.cameras.main.startFollow(this.jugador, true, 1, 1);
        this.cambiarZoomPocoAPoco();
        this.game.events.emit(EVENTOS.CAMBIO_FORMA, "fantasma");
    }

    // Se hace de día: vuelvo a la puerta de mi casa como aldeano
    volverALaPuerta() {
        const puerta = this.mapa.spawnDeCasa(this.miCasa);
        this.enCama = false;
        this.jugador.body.enable = true;
        this.jugador.forma = "aldeano";
        this.jugador.direccion = "abajo";
        this.jugador.body.reset(puerta.x, puerta.y);
        ponerAspecto(this.jugador, {
            forma: "aldeano",
            direccion: "abajo",
            andando: false,
            durmiendo: false,
        });
        this.etiqueta.setVisible(true);
        this.cameras.main.startFollow(this.jugador, true, 1, 1); // la cámara vuelve a seguirme
        this.cambiarZoomPocoAPoco();
        this.game.events.emit(EVENTOS.CAMBIO_FORMA, "aldeano");
    }
}
