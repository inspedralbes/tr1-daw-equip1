const estado = require('../state/jugadores');
const { crearEstadoNoche } = require('../state/noche');
const { crearPista } = require('../state/pistas');
const { crearServidoresIce } = require('../turnCredentials');
const {
  programarLimpieza,
  cancelarLimpieza,
  esDesconexionRecuperable,
} = require('./recuperacion');

const estadosPorPartida = new Map();
const alTerminarPartidaPorIo = new WeakMap();
// Reloj (setInterval) de cada partida
const relojesPorPartida = new Map();
// Partidas que ya han acabado (alguien ha ganado)
const partidasTerminadas = new Set();
// El pozo de cada partida: { dia, elegido: { id, nom }, pista, yaHanMirado: [ids] }
const pozosPorPartida = new Map();

// Cada amanecer el pozo elige a una persona viva que todavía no haya tenido su turno
// (cuando ya lo han tenido todos, se empieza otra vuelta) y prepara su pista secreta.
// A todos se les dice a quién ha elegido, pero la pista solo la puede leer esa persona.
function elegirAlguienParaElPozo(io, partidaId, noche) {
  const vivos = [];
  for (const jugador of estado.listarJugadores(partidaId)) {
    if (!jugador.muerto) {
      vivos.push(jugador);
    }
  }
  if (vivos.length === 0) {
    return;
  }

  let pozo = pozosPorPartida.get(partidaId);
  if (!pozo) {
    pozo = { dia: 0, elegido: null, pista: null, yaHanMirado: [] };
    pozosPorPartida.set(partidaId, pozo);
  }

  // Candidatos: los vivos que aún no han tenido su turno
  let candidatos = vivos.filter((jugador) => !pozo.yaHanMirado.includes(jugador.id));
  if (candidatos.length === 0) {
    pozo.yaHanMirado = [];
    candidatos = vivos;
  }
  const elegido = candidatos[Math.floor(Math.random() * candidatos.length)];

  const dia = noche.obtenerTiempo().dia;
  const numeroDeNoche = dia - 1; // el día 2 empieza después de la noche 1
  pozo.dia = dia;
  pozo.elegido = { id: elegido.id, nom: elegido.nom };
  pozo.pista = crearPista(vivos, noche.obtenerLobos(), numeroDeNoche, elegido.id);
  pozo.yaHanMirado.push(elegido.id);

  // A todos: quién puede asomarse hoy (la pista NO se manda aquí)
  io.to(partidaId).emit('pozo', { dia: dia, elegido: pozo.elegido });
}

function emitirCompanerosLobo(io, partidaId) {
  const lobos = estado.listarJugadores(partidaId).filter(({ id }) => {
    const socket = io.sockets.sockets.get(id);
    return socket?.data.rolPartida === 'lobo';
  });

  for (const lobo of lobos) {
    const socket = io.sockets.sockets.get(lobo.id);
    socket.emit('companerosLobo', {
      ids: lobos.filter(({ id }) => id !== lobo.id).map(({ id }) => id),
    });
  }
}

function obtenerEstadoNoche(partidaId) {
  let noche = estadosPorPartida.get(partidaId);
  if (!noche) {
    noche = crearEstadoNoche();
    estadosPorPartida.set(partidaId, noche);
  }
  return noche;
}

// Busca un jugador de la partida por su id. Si no está, devuelve null.
function buscarJugador(partidaId, id) {
  for (const jugador of estado.listarJugadores(partidaId)) {
    if (jugador.id === id) {
      return jugador;
    }
  }
  return null;
}

// Ids de los lobos de la partida que siguen vivos
function lobosVivos(partidaId, noche) {
  const vivos = [];
  for (const loboId of noche.obtenerLobos()) {
    const lobo = buscarJugador(partidaId, loboId);
    if (lobo !== null && !lobo.muerto) {
      vivos.push(loboId);
    }
  }
  return vivos;
}

// Manda a cada lobo cómo va la votación de la manada:
// [{ id, nom, decision: 'pensando' | 'abstenerse' | 'atacar', victima: nombre o null }]
function enviarVotosALosLobos(io, partidaId, noche) {
  const lista = [];
  for (const loboId of noche.obtenerLobos()) {
    const lobo = buscarJugador(partidaId, loboId);
    // Los lobos que no están o que han muerto no salen en la lista
    if (lobo === null || lobo.muerto) {
      continue;
    }
    const voto = noche.votoDe(loboId);
    let decision = 'atacar';
    let victima = null;
    if (voto === undefined) {
      decision = 'pensando';
    } else if (voto === null) {
      decision = 'abstenerse';
    } else {
      const elegido = buscarJugador(partidaId, voto);
      if (elegido !== null) {
        victima = elegido.nom;
      }
    }
    lista.push({ id: loboId, nom: lobo.nom, decision: decision, victima: victima });
  }

  for (const loboId of noche.obtenerLobos()) {
    io.to(loboId).emit('votos', lista);
  }
}

// Mira si algún bando ha ganado. Se llama cada vez que alguien muere o se va.
//  - Si no queda ningún lobo vivo, ganan los aldeanos.
//  - Si quedan tantos lobos vivos como aldeanos vivos (o más), ganan los lobos.
// Si alguien gana, avisa a todos con 'finDePartida' y para el reloj.
function comprobarFinDePartida(io, partidaId) {
  const noche = estadosPorPartida.get(partidaId);
  if (!noche) {
    return false;
  }
  if (partidasTerminadas.has(partidaId)) {
    return true;
  }

  let lobosVivos = 0;
  let aldeanosVivos = 0;
  const nombresDeLosLobos = [];
  for (const jugador of estado.listarJugadores(partidaId)) {
    const esLobo = noche.rolDe(jugador.id) === 'lobo';
    if (esLobo) {
      nombresDeLosLobos.push(jugador.nom);
    }
    if (jugador.muerto) {
      continue;
    }
    if (esLobo) {
      lobosVivos = lobosVivos + 1;
    } else {
      aldeanosVivos = aldeanosVivos + 1;
    }
  }

  let ganador = null;
  if (lobosVivos === 0) {
    ganador = 'aldeanos';
  } else if (lobosVivos >= aldeanosVivos) {
    ganador = 'lobos';
  }
  if (ganador === null) {
    return false; // la partida sigue
  }

  partidasTerminadas.add(partidaId);
  pararReloj(partidaId);
  io.to(partidaId).emit('finDePartida', { ganador: ganador, lobos: nombresDeLosLobos });
  alTerminarPartidaPorIo.get(io)?.(partidaId);
  return true;
}

// Cambia de día a noche o al revés y avisa a todos los de la partida.
// Los roles ya vienen repartidos desde el lobby. Al acabar la noche muere la víctima de los lobos, si la hay.
function cambiarDeMomento(io, partidaId, noche, actualizarVotacion) {
  if (!noche.obtenerEsDeNoche()) {
    const tiempo = { ...noche.obtenerTiempo(), segundos: 0 };
    if (actualizarVotacion(partidaId, tiempo)) {
      return;
    }
  }

  // Si se está acabando la noche, se mira si los lobos se han puesto de acuerdo
  let muerto = null;
  if (noche.obtenerEsDeNoche()) {
    const victima = buscarJugador(partidaId, noche.victimaDeLaNoche(lobosVivos(partidaId, noche)));
    if (victima !== null) {
      victima.muerto = true;
      muerto = { id: victima.id, nom: victima.nom };
      emitirMensajeSistema(io, partidaId, `${victima.nom} ha muerto esta noche`);
    }
  }
  noche.borrarVotos();

  const esDeNoche = noche.cambiarMomento();
  io.to(partidaId).emit('momento', { esDeNoche });
  const tiempo = noche.obtenerTiempo();
  io.to(partidaId).emit('tiempo', tiempo);

  if (esDeNoche) {
    actualizarVotacion(partidaId, tiempo);
    enviarVotosALosLobos(io, partidaId, noche); // empieza la votación: todos «pensando»
  } else {
    io.to(partidaId).emit('amanecer', { muerto: muerto }); // muerto es null si no ha muerto nadie
    if (muerto !== null && comprobarFinDePartida(io, partidaId)) {
      return;
    }
    // Si la partida sigue, el pozo elige a quién le susurra hoy
    if (!partidasTerminadas.has(partidaId)) {
      actualizarVotacion(partidaId, tiempo);
      elegirAlguienParaElPozo(io, partidaId, noche);
    }
  }
}

// Empieza la cuenta atrás de una partida: cada segundo resta 1 y avisa a todos.
// Cuando llega a 0, cambia de día a noche o al revés.
function empezarReloj(io, partidaId, noche, actualizarVotacion) {
  // Si ya tiene reloj, no se crea otro
  if (relojesPorPartida.has(partidaId)) {
    return;
  }

  const reloj = setInterval(() => {
    const segundos = noche.restarSegundo();
    if (segundos <= 0) {
      cambiarDeMomento(io, partidaId, noche, actualizarVotacion);
    } else {
      const tiempo = noche.obtenerTiempo();
      io.to(partidaId).emit('tiempo', tiempo);
      actualizarVotacion(partidaId, tiempo);
    }
  }, 1000);

  relojesPorPartida.set(partidaId, reloj);
  actualizarVotacion(partidaId, noche.obtenerTiempo());
}

// Para la cuenta atrás de una partida (cuando ya no queda nadie)
function pararReloj(partidaId) {
  const reloj = relojesPorPartida.get(partidaId);
  if (reloj) {
    clearInterval(reloj);
    relojesPorPartida.delete(partidaId);
  }
}

function emitirMensajeSistema(io, partidaId, text) {
  io.to(partidaId).emit('chat:mensaje', { tipo: 'sistema', text });
}

function describirSenalValida(descripcion, tipo) {
  return (
    descripcion !== null &&
    typeof descripcion === 'object' &&
    descripcion.type === tipo &&
    typeof descripcion.sdp === 'string' &&
    descripcion.sdp.length > 0 &&
    descripcion.sdp.length <= 100_000
  );
}

function registrarPueblo(
  io,
  actualizarVotacion = () => false,
  alTerminarPartida = () => {},
) {
  alTerminarPartidaPorIo.set(io, alTerminarPartida);

  io.on('connection', (socket) => {
    if (socket.recovered) {
      cancelarLimpieza(socket.id);
    }
    let jugador = null;
    let partidaId = null;
    let noche = null;

    function reenviarSenal(evento, datos, validar) {
      const destinoId = datos?.to;
      const destino = typeof destinoId === 'string' && destinoId.length <= 128
        ? io.sockets.sockets.get(destinoId)
        : null;
      const destinoActivo = destino &&
        jugador &&
        partidaId &&
        socket.data.partidaEmpezada &&
        destino.data.partidaEmpezada &&
        String(destino.data.partidaId) === partidaId &&
        estado.listarJugadores(partidaId).some(({ id }) => id === destinoId);

      if (!destinoActivo || !validar(datos)) {
        socket.emit('voice:error', { codigo: 'senal-no-valida' });
        return;
      }

      const { to, ...senal } = datos;
      destino.emit(evento, { from: socket.id, ...senal });
    }

    function quitarJugador() {
      cancelarLimpieza(socket.id);
      if (!jugador) return;

      const idPartida = partidaId;
      const nombre = jugador.nom;
      estado.quitarJugador(socket.id, idPartida);
      noche.quitarJugador(socket.id);
      socket.leave(idPartida);
      emitirMensajeSistema(io, idPartida, `${nombre} ha abandonado la partida`);
      io.to(idPartida).emit('jugadorSale', socket.id);
      jugador = null;

      if (estado.contarJugadores(idPartida) === 0) {
        estadosPorPartida.delete(idPartida);
        partidasTerminadas.delete(idPartida);
        pozosPorPartida.delete(idPartida);
        pararReloj(idPartida);
      } else {
        emitirCompanerosLobo(io, idPartida);
        // Si se ha ido el último lobo (o un aldeano y ahora empatan), alguien gana
        comprobarFinDePartida(io, idPartida);
      }
    }

    socket.on('player:join', () => {
      if (jugador) return;

      if (
        !socket.data.partidaId ||
        !socket.data.partidaEmpezada ||
        !socket.data.nom ||
        !socket.data.skin ||
        !['aldeano', 'lobo'].includes(socket.data.rolPartida)
      ) {
        socket.emit('entradaRechazada', { motivo: 'partida-no-disponible' });
        return;
      }

      partidaId = String(socket.data.partidaId);
      if (socket.recovered) {
        jugador = buscarJugador(partidaId, socket.id);
        if (jugador === null) {
          socket.emit('entradaRechazada', { motivo: 'sesion-no-recuperable' });
          return;
        }
      } else {
        jugador = estado.agregarJugador(
          socket.id,
          socket.data.nom,
          socket.data.skin,
          partidaId,
          socket.data.partidaMax,
        );
      }

      if (jugador === null) {
        socket.emit('salaLlena');
        partidaId = null;
        return;
      }
      if (jugador === false) {
        jugador = null;
        partidaId = null;
        socket.emit('personajeNoDisponible');
        return;
      }
      noche = obtenerEstadoNoche(partidaId);
      noche.asignarRol(socket.id, socket.data.rolPartida, socket.data.numeroDeLobo);
      socket.join(partidaId);

      socket.emit('bienvenida', {
        miId: socket.id,
        miCasa: jugador.casa,
        miPersonaje: jugador.personaje,
        jugadores: estado.listarJugadores(partidaId),
        esDeNoche: noche.obtenerEsDeNoche(),
        estoyMuerto: jugador.muerto === true,
      });

      // La cuenta atrás empieza con el primer jugador. Al que entra se le envía ya el tiempo.
      empezarReloj(io, partidaId, noche, actualizarVotacion);
      socket.emit('tiempo', noche.obtenerTiempo());

      // Si hoy el pozo ya ha elegido a alguien, también se lo decimos al que entra
      const pozo = pozosPorPartida.get(partidaId);
      if (pozo && pozo.elegido) {
        socket.emit('pozo', { dia: pozo.dia, elegido: pozo.elegido });
      }

      if (noche.rolDe(socket.id) !== null) {
        socket.emit('tuRol', {
          rol: noche.rolDe(socket.id),
          numeroDeLobo: noche.numeroDeLobo(socket.id),
        });
      }

      // Si entra un lobo de noche, que vea cómo va la votación
      if (noche.obtenerEsDeNoche()) {
        enviarVotosALosLobos(io, partidaId, noche);
      }

      socket.to(partidaId).emit('jugadorNuevo', jugador);
      emitirCompanerosLobo(io, partidaId);
    });

    socket.on('player:move', (datos) => {
      if (!jugador) return;

      const jugadorActualizado = estado.actualizarJugador(socket.id, datos, partidaId);
      if (jugadorActualizado) {
        socket.to(partidaId).emit('jugadorMovido', jugadorActualizado);
      }
    });
    
    // Voz: se reenvían las señales de WebRTC entre jugadores de la misma partida
    socket.on('voice:ice-servers', (responder) => {
      if (typeof responder !== 'function') return;
      if (!jugador || !partidaId || !socket.data.partidaEmpezada) {
        responder({ error: 'partida-no-activa' });
        return;
      }

      try {
        const iceServers = crearServidoresIce({
          configuration: process.env.TURN_ICE_SERVERS,
          secret: process.env.TURN_SHARED_SECRET,
          identity: socket.id,
        });
        responder({ iceServers });
      } catch (error) {
        console.error('No se pudo crear la configuración ICE:', error.message);
        responder({ error: 'configuracion-ice-no-valida', mensaje: error.message });
      }
    });

    // Tecla N: salta a la siguiente fase sin esperar (para hacer pruebas)
    socket.on('voice:offer', (datos) => {
      reenviarSenal(
        'voice:offer',
        datos,
        ({ description }) => describirSenalValida(description, 'offer'),
      );
    });

    socket.on('voice:answer', (datos) => {
      reenviarSenal(
        'voice:answer',
        datos,
        ({ description }) => describirSenalValida(description, 'answer'),
      );
    });

    socket.on('voice:ice-candidate', (datos) => {
      reenviarSenal(
        'voice:ice-candidate',
        datos,
        ({ candidate }) => (
          candidate !== null &&
          typeof candidate === 'object' &&
          typeof candidate.candidate === 'string' &&
          candidate.candidate.length <= 2048
        ),
      );
    });

    // Alguien se asoma al pozo. Solo el elegido de hoy recibe la pista; al resto, nada.
    // "responder" es la función que manda el navegador para recibir la respuesta.
    socket.on('pozo:mirar', (responder) => {
      if (typeof responder !== 'function') return;
      if (!jugador || jugador.muerto) {
        responder({ pista: null });
        return;
      }
      const pozo = pozosPorPartida.get(partidaId);
      if (!pozo || !pozo.elegido || pozo.elegido.id !== socket.id) {
        responder({ pista: null });
        return;
      }
      responder({ dia: pozo.dia, pista: pozo.pista });
    });

    // Tecla N: salta a la siguiente fase sin esperar (para hacer pruebas)
    socket.on('noche:cambiar', () => {
      if (socket.data.modo !== 'tester') return; // solo testers
      if (!jugador || partidasTerminadas.has(partidaId)) return;
      cambiarDeMomento(io, partidaId, noche, actualizarVotacion);
    });

    // Tecla M: me muero sin esperar a los lobos (para hacer pruebas)
    socket.on('prueba:morir', () => {
      if (socket.data.modo !== 'tester') return; // solo testers
      if (!jugador || jugador.muerto) return;
      jugador.muerto = true;
      // Los demás reciben mis datos con muerto = true y dejan de verme
      socket.to(partidaId).emit('jugadorMovido', jugador);
      emitirMensajeSistema(io, partidaId, `${jugador.nom} ha muerto`);
      comprobarFinDePartida(io, partidaId);
    });

    // Tecla V: salta a la votación. Pone el reloj del día a 71 s y en el siguiente segundo
    // votacion.js empieza el aviso (a 70 s), luego el debate y la votación, como siempre.
    socket.on('prueba:votacion', () => {
      if (socket.data.modo !== 'tester' || !jugador || partidasTerminadas.has(partidaId)) return;
      if (noche.obtenerEsDeNoche()) cambiarDeMomento(io, partidaId, noche, actualizarVotacion); // primero, de día
      if (partidasTerminadas.has(partidaId) || noche.obtenerTiempo().segundos <= 71) return; // ya ha empezado
      noche.ponerSegundos(71);
      io.to(partidaId).emit('tiempo', noche.obtenerTiempo());
    });

    // Un lobo vota a quién atacar esta noche: { victimaId } (null = se abstiene)
    socket.on('lobo:votar', (datos) => {
      if (!jugador) return;
      // Solo pueden votar los lobos vivos, y solo de noche
      if (!noche.obtenerEsDeNoche() || noche.rolDe(socket.id) !== 'lobo' || jugador.muerto) {
        return;
      }

      const victimaId = datos.victimaId;
      if (victimaId !== null) {
        // La víctima tiene que existir, estar viva y no ser un lobo
        const victima = buscarJugador(partidaId, victimaId);
        if (victima === null || victima.muerto || noche.rolDe(victimaId) === 'lobo') {
          return;
        }
      }

      noche.votar(socket.id, victimaId);
      enviarVotosALosLobos(io, partidaId, noche);
    });

    // Chat de la partida
    socket.on('chat:enviar', (text) => {
      if (!jugador || typeof text !== 'string') return;

      const missatge = text.trim().slice(0, 200);
      if (!missatge) return;

      const estaMuerto = jugador.muerto === true;
      const canal = estaMuerto ? 'muertos' : 'vivos';
      for (const destinatario of estado.listarJugadores(partidaId)) {
        if ((destinatario.muerto === true) !== estaMuerto) continue;
        io.to(destinatario.id).emit('chat:mensaje', {
          canal,
          nom: jugador.nom,
          text: missatge,
        });
      }
    });

    socket.on('player:leave', quitarJugador);
    socket.on('disconnect', (razon) => {
      if (esDesconexionRecuperable(razon)) {
        programarLimpieza(socket.id, quitarJugador);
        return;
      }
      quitarJugador();
    });
  });
}

module.exports = { registrarPueblo, comprobarFinDePartida };