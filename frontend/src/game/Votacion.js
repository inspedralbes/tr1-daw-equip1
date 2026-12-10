// La parte del juego (Phaser) de la votación:
//  - Teletransporta a mi jugador a su sitio en la redonda alrededor del pozo y lo deja fijo.
// La muerte del más votado no se hace aquí: llega por el evento 'amanecer' y la gestiona
// el mismo código que cuando matan los lobos (useRealtime -> PlazaView -> alMorir de PuebloScene).
// El panel con los contadores y el desplegable está en VotacionUI.vue.
import { socket } from '../socket.js';

// Centro de la plaza (el pozo). Todos miran hacia aquí.
export const CENTRO = { x: 560, y: 392 };

// Los 8 sitios del octógono alrededor del pozo, en orden (dando la vuelta).
// Cambia aquí las coordenadas si quieres moverlos.
export const PUNTOS_PLAZA = [
    { x: 624, y: 414 },
    { x: 586, y: 444 },
    { x: 533, y: 444 },
    { x: 495, y: 413 },
    { x: 496, y: 370 },
    { x: 534, y: 340 },
    { x: 587, y: 340 },
    { x: 625, y: 371 },
];

// Fases en las que los vivos están quietos en la plaza
const FASES_EN_LA_PLAZA = ['debate', 'votando', 'resultado'];

// Sitio de la redonda que le toca al que está en la posición "posicion" de "total" jugadores.
// Se reparten a la misma distancia: con 4 jugadores se usan los sitios 0, 2, 4 y 6.
export function puntoDeLaPlaza(posicion, total) {
    const cuantos = Math.max(1, Math.min(total, PUNTOS_PLAZA.length));
    const indice = Math.round((posicion % cuantos) * PUNTOS_PLAZA.length / cuantos) % PUNTOS_PLAZA.length;
    return PUNTOS_PLAZA[indice];
}

// Dirección en la que hay que mirar para ver el centro de la plaza
export function mirarAlCentro(punto) {
    const dx = CENTRO.x - punto.x;
    const dy = CENTRO.y - punto.y;
    if (Math.abs(dx) > Math.abs(dy)) {
        return dx > 0 ? 'derecha' : 'izquierda';
    }
    return dy > 0 ? 'abajo' : 'arriba';
}

export class Votacion {
    constructor(escena, mapa) {
        this.escena = escena;
        this.mapa = mapa;
        this.estoyFijo = false; // true mientras estoy parado en la plaza
        this.punto = null; // mi sitio en la plaza mientras estoy fijo
        this.ordenPendiente = null; // si llega la votación antes de tener jugador
        this.destruida = false;

        this.alRecibirFase = (datos) => {
            // Un error aquí no puede cortar a los demás que escuchan 'votacion:fase'
            try {
                this.recibirFase(datos);
            } catch (error) {
                console.error('Votación: no se ha podido aplicar la fase', error);
            }
        };

        socket.on('votacion:fase', this.alRecibirFase);
    }

    recibirFase(datos) {
        if (this.destruida) return;
        if (FASES_EN_LA_PLAZA.includes(datos?.fase) && Array.isArray(datos.orden)) {
            this.irALaPlaza(datos.orden);
        } else if (datos?.fase === 'noche' || datos?.fase === 'dia') {
            this.soltar();
        }
    }

    // "orden" es la lista de ids de los jugadores vivos. Mi posición en la lista
    // dice qué sitio de la redonda me toca.
    irALaPlaza(orden) {
        const escena = this.escena;
        if (escena.estoyMuerto) {
            return; // los fantasmas no votan: me quedo donde estoy
        }
        if (escena.jugador === null || escena.jugador === undefined) {
            // Todavía no tengo personaje: voy a la plaza en cuanto lo tenga
            this.ordenPendiente = orden;
            return;
        }

        let posicion = orden.indexOf(socket.id);
        let total = orden.length;
        if (posicion === -1) {
            // Estoy vivo pero no salgo en la lista (p. ej. me he reconectado y tengo otro id):
            // me pongo en el siguiente sitio libre en vez de quedarme suelto.
            posicion = orden.length;
            total = orden.length + 1;
        }

        this.punto = puntoDeLaPlaza(posicion, total);
        this.ordenPendiente = null;
        this.estoyFijo = true;
        this.colocar();
    }

    // Me pone en mi sitio de la plaza, quieto y mirando al pozo
    colocar() {
        const escena = this.escena;
        const jugador = escena.jugador;
        if (!this.estoyFijo || this.punto === null || !jugador?.body) {
            return;
        }

        // Por si estaba durmiendo en la cama
        escena.enCama = false;
        jugador.body.enable = true;
        // body.reset mueve a la vez el sprite y su caja de choque, y para la velocidad
        jugador.body.reset(this.punto.x, this.punto.y);
        jugador.direccion = mirarAlCentro(this.punto);
        escena.cameras.main.startFollow(jugador, true, 1, 1);
    }

    // PuebloScene lo llama al crear mi jugador, por si la votación ya había empezado
    alCrearJugador() {
        if (this.ordenPendiente !== null) {
            this.irALaPlaza(this.ordenPendiente);
        }
    }

    // Se acaba la votación: ya me puedo mover otra vez
    soltar() {
        this.estoyFijo = false;
        this.punto = null;
        this.ordenPendiente = null;
    }

    // Se llama al cerrar o destruir la escena
    destruir() {
        this.destruida = true;
        socket.off('votacion:fase', this.alRecibirFase);
    }
}
