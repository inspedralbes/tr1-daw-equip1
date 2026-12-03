
import { ref, shallowRef } from 'vue';
import { socket as salaSocket } from '@/socket';
import { MILISEGUNDOS_ENTRE_ENVIOS } from '@/game/constantes.js';
import { crearVoz } from '@/voz/voz.js';

export function useRealtime() {
    const estadoRed = ref('Sin conectar');
    const miId = ref(null);
    const miCasa = ref(null);
    const miPersonaje = ref(null);
    const miRol = ref(null);
    const esDeNoche = ref(false);

    const jugadoresRemotos = shallowRef({});

    // Estado de la voz
    const estadoVoz = ref('Esperando conexión');
    const microfonoActivo = ref(true);

    let socket = null;
    let manejadores = null;
    let voz = null;

    // Crea el sistema de voz
    function iniciarVoz() {
        if (voz) {
            voz.cerrar();
        }

        voz = crearVoz(socket, miId.value, (estado, activo) => {
            estadoVoz.value = estado;
            microfonoActivo.value = activo;
        });

        voz.cambiarNoche(esDeNoche.value);
        voz.actualizarPosiciones(jugadoresRemotos.value);

        // Conecta con los jugadores que ya estaban en la partida
        for (const id of Object.keys(jugadoresRemotos.value)) {
            voz.agregarJugador(id);
        }
    }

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

            if (voz) {
                voz.cerrar();
                voz = null;
            }

            estadoVoz.value = 'Esperando conexión';
        };

        // Recibe los datos iniciales de la partida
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

            iniciarVoz();
        };

        // Un jugador entra o se mueve
        const alRecibirJugador = (jugador) => {
            guardarJugador(jugador);
        };

        // Un jugador abandona la partida
        const alSalirJugador = (id) => {
            const copia = { ...jugadoresRemotos.value };
            delete copia[id];

            jugadoresRemotos.value = copia;

            if (voz) {
                voz.quitarJugador(id);
                voz.actualizarPosiciones(copia);
            }
        };

        // Recibe mi rol
        const alRecibirRol = (datos) => {
            miRol.value = datos;
        };

        // Cambia entre día y noche
        const alRecibirMomento = (datos) => {
            esDeNoche.value = datos.esDeNoche;

            if (voz) {
                voz.cambiarNoche(esDeNoche.value);
            }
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
            momento: alRecibirMomento,
            salaLlena: alLlenarseSala,
            personajeNoDisponible: alNoDisponible,
            entradaRechazada: alRechazarEntrada,
        };

        for (const [evento, manejador] of Object.entries(manejadores)) {
            socket.on(evento, manejador);
        }

        if (socket.connected) {
            entrar();
        } else {
            estadoRed.value = 'Conectando…';
        }
    }

    // Añade o actualiza un jugador remoto
    function guardarJugador(jugador) {
        if (!jugador || jugador.id === miId.value) {
            return;
        }

        const copia = { ...jugadoresRemotos.value };
        copia[jugador.id] = jugador;

        jugadoresRemotos.value = copia;

        if (voz) {
            voz.actualizarPosiciones(copia);
            voz.agregarJugador(jugador.id);
        }
    }

    // Envía mi movimiento cada cierto tiempo
    let estadoPendiente = null;
    let temporizador = null;

    function enviarMovimiento(estado) {
        if (socket === null || !socket.connected) {
            return;
        }

        estadoPendiente = estado;

        // Actualiza mi posición para calcular la distancia de voz
        if (voz) {
            voz.actualizarPosicionLocal(estado.x, estado.y);
        }

        if (temporizador !== null) {
            return;
        }

        temporizador = setTimeout(() => {
            socket.emit('player:move', estadoPendiente);
            temporizador = null;
        }, MILISEGUNDOS_ENTRE_ENVIOS);
    }

    // Cambia el momento de la partida
    function pedirCambioDeMomento() {
        if (socket === null || !socket.connected) {
            return;
        }

        socket.emit('noche:cambiar');
    }

    // Activa o silencia mi micrófono
    function alternarMicrofono() {
        if (voz) {
            voz.alternarMicrofono();
        }
    }

    // Desconecta todo
    function desconectar() {
        clearTimeout(temporizador);
        temporizador = null;

        if (voz) {
            voz.cerrar();
            voz = null;
        }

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
        jugadoresRemotos,

        estadoVoz,
        microfonoActivo,

        conectar,
        enviarMovimiento,
        pedirCambioDeMomento,
        alternarMicrofono,
        desconectar,
    };
}