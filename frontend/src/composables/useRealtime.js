// Conexión con el servidor por Socket.IO.
// Se usa desde un componente con: const red = useRealtime()
import { ref, shallowRef } from "vue";
import { socket as salaSocket } from "@/socket";
import { MILISEGUNDOS_ENTRE_ENVIOS } from "@/game/constantes.js";
import { useChatStore } from "@/stores/chat";

export function useRealtime() {
  const tiempo = ref(null); // { segundos, duracion, esDeNoche, dia }: llega cada segundo
  const estadoRed = ref("Sin conectar"); // texto que se muestra en el panel
  const errorEntrada = ref(null);
  const miId = ref(null);
  const miCasa = ref(null); // número de casa, de 0 a 7
  const miPersonaje = ref(null);
  const miRol = ref(null); // { rol: 'lobo' o 'aldeano', numeroDeLobo }
  const esDeNoche = ref(false);
  const votosDeLosLobos = ref(null); // solo si soy lobo: [{ id, nom, decision, victima }]
  const amanecer = ref(null); // llega al acabar cada noche: { muerto } (muerto es null si no murió nadie)
  const estoyMuerto = ref(false);
  const finDePartida = ref(null); // cuando alguien gana: { ganador: 'lobos' o 'aldeanos', lobos: [nombres] }
  const pozo = ref(null); // a quién le habla hoy el pozo: { dia, elegido: { id, nom } }
  const companerosLobo = shallowRef([]); // solo si soy lobo: ids de los otros lobos
  const chat = useChatStore();

  // Los demás jugadores: { id: { id, nom, casa, x, y, dir, andando, forma, durmiendo } }
  // Con shallowRef, Vue solo detecta el cambio si se cambia el objeto entero. Por eso se hacen copias.
  const jugadoresRemotos = shallowRef({});

  let socket = null;
  let manejadores = null;

  function conectar() {
    socket = salaSocket;

    const entrar = () => {
      estadoRed.value = "Recuperando partida…";
      socket.emit("player:join");
    };

    const alErrorDeConexion = () => {
      estadoRed.value = "No se puede conectar con el servidor";
    };

    const alDesconectar = () => {
      estadoRed.value = "Desconectado";
      jugadoresRemotos.value = {};
      miId.value = null;
      miCasa.value = null;
      miPersonaje.value = null;
      miRol.value = null;
      companerosLobo.value = [];
    };

    // Respuesta a player:join: mi id, mi casa, la lista de todos los jugadores y si es de noche
    const alRecibirBienvenida = (datos) => {
      estadoRed.value = "Conectado";
      errorEntrada.value = null;
      miId.value = datos.miId;
      miCasa.value = datos.miCasa;
      miPersonaje.value = datos.miPersonaje;
      esDeNoche.value = datos.esDeNoche;
      estoyMuerto.value = datos.estoyMuerto === true;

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

    // Solo a los lobos: cómo va la votación de la manada
    const alRecibirVotos = (lista) => {
      votosDeLosLobos.value = lista;
    };

    // Llega a todos al acabar la noche: si alguien ha muerto
    const alAmanecer = (datos) => {
      amanecer.value = datos;
      if (datos.muerto === null) {
        return;
      }
      if (datos.muerto.id === miId.value) {
        estoyMuerto.value = true;
        return;
      }
      // Es otro jugador: se marca como muerto en mi lista
      const jugador = jugadoresRemotos.value[datos.muerto.id];
      if (jugador !== undefined) {
        const copia = { ...jugadoresRemotos.value };
        copia[datos.muerto.id] = { ...jugador, muerto: true };
        jugadoresRemotos.value = copia;
      }
    };

    // Llega a todos cada amanecer: a quién ha elegido hoy el pozo
    const alElegirElPozo = (datos) => {
      pozo.value = datos;
    };

    // Llega a todos cuando un bando gana
    const alAcabarLaPartida = (datos) => {
      finDePartida.value = datos;
    };

    // Llega a todos los de mi partida: un mensaje del chat
    const alRecibirMensaje = (mensaje) => {
      chat.afegirMissatge(mensaje);
    };

    const alLlenarseSala = () => {
      estadoRed.value = "La sala está llena";
    };
    const alNoDisponible = () => {
      estadoRed.value = "El personaje no está disponible";
    };
    const alRechazarEntrada = () => {
      estadoRed.value = "No se pudo recuperar la partida";
      errorEntrada.value =
        "Se perdió el acceso a la partida. Vuelve a las salas e intenta entrar de nuevo.";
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
      "chat:mensaje": alRecibirMensaje,
      tiempo: alRecibirTiempo,
      votos: alRecibirVotos,
      amanecer: alAmanecer,
      finDePartida: alAcabarLaPartida,
      pozo: alElegirElPozo,
    };
    for (const [evento, manejador] of Object.entries(manejadores)) {
      socket.on(evento, manejador);
    }

    if (socket.connected) entrar();
    else estadoRed.value = "Conectando…";
  }

  // Se llama cada vez que otro jugador solo se mueve (ver guardarJugador)
  let alMoverseOtro = null;
  function alMoverseOtroJugador(funcion) {
    alMoverseOtro = funcion;
  }

  // Añade o cambia un jugador en la lista de los demás
  function guardarJugador(jugador) {
    if (jugador === null || jugador.id === miId.value) {
      return;
    }
    // Si ya estaba y solo se ha movido, se cambia el objeto sin copiar la lista.
    // Así Vue no recalcula todo (voz, vídeos, lista de nombres) decenas de veces por segundo
    // y Phaser solo actualiza a este jugador. Copiar la lista queda para entradas y muertes.
    const actual = jugadoresRemotos.value[jugador.id];
    if (actual !== undefined && (actual.muerto === true) === (jugador.muerto === true)) {
      Object.assign(actual, jugador);
      alMoverseOtro?.(actual);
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
      socket.emit("player:move", estadoPendiente);
      temporizador = null;
    }, MILISEGUNDOS_ENTRE_ENVIOS);
  }

  // Pide al servidor que se haga de noche (o de día) para todos
  function pedirCambioDeMomento() {
    if (socket === null || !socket.connected) {
      return;
    }
    socket.emit("noche:cambiar");
  }

  // Soy lobo: voto a quién atacar esta noche. Con null me abstengo.
  function votarComoLobo(victimaId) {
    if (socket === null || !socket.connected) {
      return;
    }
    socket.emit("lobo:votar", { victimaId: victimaId });
  }

  // Tecla M: me muero sin esperar a los lobos (para hacer pruebas)
  function morirParaProbar() {
    if (socket === null || !socket.connected) {
      return;
    }
    socket.emit("prueba:morir");
    estoyMuerto.value = true;
  }

  // Envía un mensaje al chat de mi partida
  function enviarMensaje(text) {
    if (socket === null || !socket.connected) {
      return;
    }
    socket.emit("chat:enviar", text);
  }

  // Me asomo al pozo: el servidor me contesta con mi pista, o con { pista: null } si hoy no me toca.
  // "alResponder" es la función que se ejecuta cuando llega la respuesta.
  function mirarElPozo(alResponder) {
    if (socket === null || !socket.connected) {
      alResponder({ pista: null });
      return;
    }
    socket.emit('pozo:mirar', alResponder);
  }

  function desconectar() {
    clearTimeout(temporizador);
    if (socket !== null) {
      socket.emit("player:leave");
      for (const [evento, manejador] of Object.entries(manejadores ?? {})) {
        socket.off(evento, manejador);
      }
      socket = null;
      manejadores = null;
    }
  }

  return {
    estadoRed,
    errorEntrada,
    miId,
    miCasa,
    miPersonaje,
    miRol,
    esDeNoche,
    companerosLobo,
    jugadoresRemotos,
    tiempo,
    votosDeLosLobos,
    amanecer,
    estoyMuerto,
    finDePartida,
    pozo,
    mirarElPozo,
    conectar,
    alMoverseOtroJugador,
    votarComoLobo,
    morirParaProbar,
    enviarMovimiento,
    pedirCambioDeMomento,
    enviarMensaje,
    desconectar,
  };
}
