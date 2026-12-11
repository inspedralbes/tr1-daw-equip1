// La parte del juego (Phaser) de la votación:
//  - Teletransporta a mi jugador a su sitio del octógono de la plaza y lo deja fijo.
// La muerte del más votado no se hace aquí: llega por el evento 'amanecer' y la gestiona
// el mismo código que cuando matan los lobos (useRealtime -> PlazaView -> alMorir de PuebloScene).
// El panel con los contadores y el desplegable está en VotacionUI.vue.
import { socket } from '../socket.js';
import { ponerAspecto } from './Personajes.js';
import { EVENTOS } from './eventos.js';

// Centro de la plaza (el pozo). Todos miran hacia aquí.
const CENTRO = { x: 560, y: 392 };

// Los 8 sitios del octógono, en orden. Cambia aquí las coordenadas si quieres moverlos.
const PUNTOS_PLAZA = [
    { x: 624, y: 414 },
    { x: 586, y: 444 },
    { x: 533, y: 444 },
    { x: 495, y: 413 },
    { x: 496, y: 370 },
    { x: 534, y: 340 },
    { x: 587, y: 340 },
    { x: 625, y: 371 },
];

export class Votacion {
    constructor(escena, mapa) {
        this.escena = escena;
        this.mapa = mapa;
        this.estoyFijo = false; // true mientras estoy parado en la plaza
        this.ordenPendiente = null;
        this.posicionPendiente = null;

        this.alRecibirFase = (datos) => {
            if (datos.fase === 'debate') {
                this.ordenPendiente = null;
                if (!Array.isArray(datos.orden)) {
                    return;
                }
                this.ordenPendiente = [...datos.orden];
                this.aplicarOrdenPendiente();
            } else if (datos.fase === 'noche' || datos.fase === 'dia') {
                this.ordenPendiente = null;
                this.posicionPendiente = null;
                this.soltar();
            }
        };

        this.alRecibirJugadorMovido = (datos) => {
            if (datos.id !== socket.id) {
                return;
            }
            if (!datos.posicionFija) {
                return;
            }

            this.posicionPendiente = {
                x: datos.x,
                y: datos.y,
                dir: datos.dir,
                forma: datos.forma,
            };
            this.aplicarPosicionPendiente();
        };

        socket.on('votacion:fase', this.alRecibirFase);
        socket.on('jugadorMovido', this.alRecibirJugadorMovido);
    }

    // Aplica la orden en cuanto Phaser haya creado al jugador local.
    aplicarOrdenPendiente() {
        if (this.ordenPendiente !== null) {
            this.irALaPlaza(this.ordenPendiente);
        }
    }

    aplicarPosicionPendiente() {
        if (this.posicionPendiente !== null && this.escena.jugador?.body) {
            if (this.aplicarPosicion(this.posicionPendiente)) {
                this.posicionPendiente = null;
            }
        }
    }

    // "orden" es la lista de ids de los jugadores vivos. Mi posición en la lista
    // dice qué sitio del octógono me toca: el primero va al sitio 0, el segundo al 1...
    irALaPlaza(orden) {
        const posicion = orden.indexOf(socket.id);
        if (posicion === -1) {
            this.ordenPendiente = null;
            return; // si no estoy en la lista (estoy muerto), me quedo donde estoy
        }

        const jugador = this.escena.jugador;
        if (!jugador?.body) {
            this.ordenPendiente = [...orden];
            return;
        }

        const punto = PUNTOS_PLAZA[posicion];
        if (!punto) {
            this.ordenPendiente = null;
            return;
        }
        this.ordenPendiente = null;

        this.aplicarPosicion({
            x: punto.x,
            y: punto.y,
            dir: this.mirarAlCentro(punto),
            forma: 'aldeano',
        });
    }

    aplicarPosicion(posicion) {
        const jugador = this.escena.jugador;
        if (!jugador?.body) {
            return false;
        }
        this.escena.enCama = false;
        jugador.body.enable = true;
        // body.reset mueve a la vez el sprite y su caja de choque
        jugador.body.reset(posicion.x, posicion.y);
        jugador.direccion = posicion.dir;
        jugador.forma = posicion.forma || 'aldeano';
        ponerAspecto(jugador, {
            forma: jugador.forma,
            direccion: jugador.direccion,
            andando: false,
            durmiendo: false,
        });
        this.escena.game.events.emit(EVENTOS.CAMBIO_FORMA, jugador.forma);
        this.escena.cameras.main.startFollow(jugador, true, 1, 1);

        // dialogoAbierto = true hace que el juego no lea las teclas: me quedo quieto
        this.escena.dialogoAbierto = true;
        this.estoyFijo = true;
        return true;
    }

    // Dirección en la que hay que mirar para ver el centro de la plaza
    mirarAlCentro(punto) {
        const dx = CENTRO.x - punto.x;
        const dy = CENTRO.y - punto.y;
        if (Math.abs(dx) > Math.abs(dy)) {
            return dx > 0 ? 'derecha' : 'izquierda';
        }
        return dy > 0 ? 'abajo' : 'arriba';
    }

    // Se acaba la votación: ya me puedo mover otra vez
    soltar() {
        if (this.estoyFijo) {
            this.escena.dialogoAbierto = false;
            this.estoyFijo = false;
        }
    }

    // Se llama al cerrar la escena
    destruir() {
        socket.off('votacion:fase', this.alRecibirFase);
        socket.off('jugadorMovido', this.alRecibirJugadorMovido);
    }
}