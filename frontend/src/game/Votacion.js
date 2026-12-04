// La parte del juego (Phaser) de la votación:
//  - Teletransporta a mi jugador a su sitio del octógono de la plaza y lo deja fijo.
//  - Pone en modo espectador al jugador eliminado.
// Los mensajes llegan directamente del servidor. El panel con los contadores está en VotacionUI.vue.
import { socket } from '../socket.js';

const TRANSPARENCIA_ESPECTADOR = 0.4;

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

        this.alRecibirFase = (datos) => {
            if (datos.fase === 'debate') {
                this.irALaPlaza(datos.orden);
            } else if (datos.fase === 'dia') {
                this.soltar();
            }
        };
        this.alRecibirResultado = (datos) => {
            if (datos.eliminado !== null) {
                this.ponerEspectador(datos.eliminado.id);
            }
        };

        socket.on('votacion:fase', this.alRecibirFase);
        socket.on('votacion:resultado', this.alRecibirResultado);
    }

    // "orden" es la lista de ids de los jugadores vivos. Mi posición en la lista
    // dice qué sitio del octógono me toca: el primero el 0, el segundo el 1...
    irALaPlaza(orden) {
        const jugador = this.escena.jugador;
        const posicion = orden.indexOf(socket.id);
        if (jugador === null || posicion === -1) {
            return; // si no estoy en la lista (espectador), me quedo donde estoy
        }

        const punto = PUNTOS_PLAZA[posicion];

        // Por si estaba durmiendo en la cama
        this.escena.enCama = false;
        jugador.body.enable = true;
        // body.reset mueve a la vez el sprite y su caja de choque
        jugador.body.reset(punto.x, punto.y);
        jugador.direccion = this.mirarAlCentro(punto);
        this.escena.cameras.main.startFollow(jugador, true, 1, 1);

        // dialogoAbierto = true hace que el juego no lea las teclas: me quedo quieto
        this.escena.dialogoAbierto = true;
        this.estoyFijo = true;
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

    // Vuelve el día: ya me puedo mover otra vez
    soltar() {
        if (this.estoyFijo) {
            this.escena.dialogoAbierto = false;
            this.estoyFijo = false;
        }
    }

    // El jugador eliminado se ve transparente, como un fantasma
    ponerEspectador(id) {
        const escena = this.escena;

        if (id === socket.id) {
            // Soy yo: me vuelvo transparente y atravieso las paredes para poder mirar
            escena.jugador.setAlpha(TRANSPARENCIA_ESPECTADOR);
            escena.etiqueta.setAlpha(TRANSPARENCIA_ESPECTADOR);
            escena.jugador.body.checkCollision.none = true;
        } else {
            const remoto = escena.multijugador.remotos.get(id);
            if (remoto !== undefined) {
                remoto.grupo.setAlpha(TRANSPARENCIA_ESPECTADOR);
            }
        }
    }

    // Se llama al cerrar la escena
    destruir() {
        socket.off('votacion:fase', this.alRecibirFase);
        socket.off('votacion:resultado', this.alRecibirResultado);
    }
}