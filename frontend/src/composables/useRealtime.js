// Conexión con el servidor por Socket.IO.
// Se usa desde un componente con: const red = useRealtime()
import { ref, shallowRef } from 'vue';
import { socket as salaSocket } from '@/socket';
import { MILISEGUNDOS_ENTRE_ENVIOS } from '@/game/constantes.js';
import { useChatStore } from '@/stores/chat';

export function useRealtime() {
    const tiempo = ref(null); // { segundos, duracion, esDeNoche, dia }: llega cada segundo
    const estadoRed = ref('Sin conectar'); // texto que se muestra en el panel
    const miId = ref(null);
    const miCasa = ref(null); // número de casa, de 0 a 7
    const miPersonaje = ref(null);
    const miRol = ref(null); // { rol: 'lobo' o 'aldeano', numeroDeLobo }
    const esDeNoche = ref(false);
    const companerosLobo = shallowRef([]);
    const chat = useChatStore();

    // Los demás jugadores: { id: { id, nom, casa, x, y, dir, andando, forma, durmiendo } }
    // Con shallowRef, Vue solo detecta el cambio si se cambia el objeto entero. Por eso se hacen copias.
    const jugadoresRemotos = shallowRef({});

    let socket = null;
    let manejadores = null;

    function conectar() {
        socket = salaSocket;

        const entrar = () => {
            estadoRed.value = 'Conectado';
            socket.emit('player:join');
        };

        const alErrorDeConexion = () => {
            estadoRed.value = 'No se puede conectar con el servidor';
        };

        const alDesconectar = () => {
            estadoRed.value = 'Desconectado';
            jugadoresRemotos.value = {};
            miId.value = null;
            miCasa.value = null;
            miPersonaje.value = null;
            miRol.value = null;
            companerosLobo.value = [];
        };

        // Respuesta a player:join: mi id, mi casa, la lista de todos los jugadores y si es de noche
        const alRecibirBienvenida = (datos) => {
            miId.value = datos.miId;
            miCasa.value = datos.miCasa;
            miPersonaje.value = datos.miPersonaje;
            esDeNoche.value = datos.esDeNoche;

            const otros = {};
            for (const jugador of datos.jugadores) {
                if (jugador.id !== datos.miId) {
                    otros[jugador.id] = jugador;
                }
            }
            jugadoresRemotos.value = otros;
        };

        // Un jugador ha entrado o se ha movido
        const alRecibirJugador = (jugador) => guardarJugador(jugador);

        const alRecibirTiempo = (datos) => {
            tiempo.value = datos;
        };

        // Un jugador se ha ido
        const alSalirJugador = (id) => {
            const copia = { ...jugadoresRemotos.value };
            delete copia[id];
            jugadoresRemotos.value = copia;
        };

        // Solo me llega a mí: si soy lobo o aldeano
        const alRecibirRol = (datos) => {
            miRol.value = datos;
        };

        // El servidor solo envía esta lista a los jugadores lobo
        const alRecibirCompanerosLobo = ({ ids }) => {
            companerosLobo.value = ids;
        };

        // Llega a todos: si ahora es de día o de noche
        const alRecibirMomento = (datos) => {
            esDeNoche.value = datos.esDeNoche;
        };

        // Llega a todos los de mi partida: un mensaje del chat
        const alRecibirMensaje = (mensaje) => {
            chat.afegirMissatge(mensaje);
        };

        const alLlenarseSala = () => {
            estadoRed.value = 'La sala está llena';
        };
        const alNoDisponible = () => {
            estadoRed.value = 'El personaje no está disponible';
        };
        const alRechazarEntrada = () => {
            estadoRed.value = 'No puedes entrar en esta partida';
        };

        manejadores = {
            connect: entrar,
            connect_error: alErrorDeConexion,
            disconnect: alDesconectar,
            bienvenida: alRecibirBienvenida,
            jugadorNuevo: alRecibirJugador,
            jugadorMovido: alRecibirJugador,
            jugadorSale: alSalirJugador,
            tuRol: alRecibirRol,
            companerosLobo: alRecibirCompanerosLobo,
            momento: alRecibirMomento,
            salaLlena: alLlenarseSala,
            personajeNoDisponible: alNoDisponible,
            entradaRechazada: alRechazarEntrada,
            'chat:mensaje': alRecibirMensaje,
            tiempo: alRecibirTiempo,
        };
        for (const [evento, manejador] of Object.entries(manejadores)) {
            socket.on(evento, manejador);
        }

        if (socket.connected) entrar();
        else estadoRed.value = 'Conectando…';
    }

    // Añade o cambia un jugador en la lista de los demás
    function guardarJugador(jugador) {
        if (jugador === null || jugador.id === miId.value) {
            return;
        }
        const copia = { ...jugadoresRemotos.value };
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

    function enviarMensaje(text) {
        if (socket === null || !socket.connected) {
            return;
        }
        socket.emit('chat:enviar', text);
    }
    

    function desconectar() {
        clearTimeout(temporizador);
        if (socket !== null) {
            socket.emit('player:leave');
            for (const [evento, manejador] of Object.entries(manejadores ?? {})) {
                socket.off(evento, manejador);
            }
            socket = null;
            manejadores = null;
        }
    }

        return {
        estadoRed,
        miId,
        miCasa,
        miPersonaje,
        miRol,
        esDeNoche,
        companerosLobo,
        jugadoresRemotos,
        tiempo,
        conectar,
        enviarMovimiento,
        pedirCambioDeMomento,
        enviarMensaje,
        desconectar,
    };
}