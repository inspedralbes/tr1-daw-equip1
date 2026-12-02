// Conexión con el servidor por Socket.IO.
// Se usa desde un componente con: const red = useRealtime()
import { ref, shallowRef } from 'vue';
import { io } from 'socket.io-client';
import { MILISEGUNDOS_ENTRE_ENVIOS } from '@/game/constantes.js';

// El backend está en el mismo ordenador, en el puerto 3000
const DIRECCION_DEL_SERVIDOR = 'http://' + window.location.hostname + ':3000';

export function useRealtime() {
    const estadoRed = ref('Sin conectar'); // texto que se muestra en el panel
    const miId = ref(null);
    const miCasa = ref(null); // número de casa, de 0 a 7
    const miRol = ref(null); // { rol: 'lobo' o 'aldeano', numeroDeLobo }
    const esDeNoche = ref(false);

    // Los demás jugadores: { id: { id, nom, casa, x, y, dir, andando, forma, durmiendo } }
    // Con shallowRef, Vue solo detecta el cambio si se cambia el objeto entero. Por eso se hacen copias.
    const jugadoresRemotos = shallowRef({});

    let socket = null;

    function conectar(nom) {
        socket = io(DIRECCION_DEL_SERVIDOR);
        estadoRed.value = 'Conectando…';

        socket.on('connect', () => {
            estadoRed.value = 'Conectado';
            socket.emit('player:join', { nom: nom });
        });

        socket.on('connect_error', () => {
            estadoRed.value = 'No se puede conectar con el servidor';
        });

        socket.on('disconnect', () => {
            estadoRed.value = 'Desconectado';
            jugadoresRemotos.value = {};
        });

        // Respuesta a player:join: mi id, mi casa, la lista de todos los jugadores y si es de noche
        socket.on('bienvenida', (datos) => {
            miId.value = datos.miId;
            miCasa.value = datos.miCasa;
            esDeNoche.value = datos.esDeNoche;

            const otros = {};
            for (const jugador of datos.jugadores) {
                if (jugador.id !== datos.miId) {
                    otros[jugador.id] = jugador;
                }
            }
            jugadoresRemotos.value = otros;
        });

        // Un jugador ha entrado o se ha movido
        socket.on('jugadorNuevo', guardarJugador);
        socket.on('jugadorMovido', guardarJugador);

        // Un jugador se ha ido
        socket.on('jugadorSale', (id) => {
            const copia = {...jugadoresRemotos.value };
            delete copia[id];
            jugadoresRemotos.value = copia;
        });

        // Solo me llega a mí: si soy lobo o aldeano
        socket.on('tuRol', (datos) => {
            miRol.value = datos;
        });

        // Llega a todos: si ahora es de día o de noche
        socket.on('momento', (datos) => {
            esDeNoche.value = datos.esDeNoche;
        });

        socket.on('salaLlena', () => {
            estadoRed.value = 'La sala está llena';
        });
    }

    // Añade o cambia un jugador en la lista de los demás
    function guardarJugador(jugador) {
        if (jugador === null || jugador.id === miId.value) {
            return;
        }
        const copia = {...jugadoresRemotos.value };
        copia[jugador.id] = jugador;
        jugadoresRemotos.value = copia;
    }

    // Envía mi estado como mucho una vez cada 80 ms.
    // Se guarda siempre el último estado, y es el que se envía cuando pasa el tiempo.
    let estadoPendiente = null;
    let temporizador = null;

    function enviarMovimiento(estado) {
        if (socket === null || !socket.connected) {
            return;
        }
        estadoPendiente = estado;

        // Si ya hay un envío esperando, saldrá con este estado
        if (temporizador !== null) {
            return;
        }
        temporizador = setTimeout(() => {
            socket.emit('player:move', estadoPendiente);
            temporizador = null;
        }, MILISEGUNDOS_ENTRE_ENVIOS);
    }

    // Pide al servidor que se haga de noche (o de día) para todos
    function pedirCambioDeMomento() {
        if (socket === null || !socket.connected) {
            return;
        }
        socket.emit('noche:cambiar');
    }

    function desconectar() {
        clearTimeout(temporizador);
        if (socket !== null) {
            socket.removeAllListeners();
            socket.disconnect();
            socket = null;
        }
    }

    return {
        estadoRed,
        miId,
        miCasa,
        miRol,
        esDeNoche,
        jugadoresRemotos,
        conectar,
        enviarMovimiento,
        pedirCambioDeMomento,
        desconectar,
    };
}