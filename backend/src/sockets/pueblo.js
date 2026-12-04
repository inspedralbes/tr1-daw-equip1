const estado = require('../state/jugadores');
const { crearEstadoNoche } = require('../state/noche');

const estadosPorPartida = new Map();

// Reloj (setInterval) de cada partida
const relojesPorPartida = new Map();

function obtenerEstadoNoche(partidaId) {
  let noche = estadosPorPartida.get(partidaId);
  if (!noche) {
    noche = crearEstadoNoche();
    estadosPorPartida.set(partidaId, noche);
  }
  return noche;
}

// Cambia de día a noche o al revés y avisa a todos los de la partida.
// La primera noche se reparten los roles.
function cambiarDeMomento(io, partidaId, noche) {
  if (!noche.hayRolesRepartidos()) {
    const ids = estado.listarJugadores(partidaId).map((conectado) => conectado.id);
    noche.repartirRoles(ids);
    for (const id of ids) {
      io.to(id).emit('tuRol', {
        rol: noche.rolDe(id),
        numeroDeLobo: noche.numeroDeLobo(id),
      });
    }
  }

  const esDeNoche = noche.cambiarMomento();
  io.to(partidaId).emit('momento', { esDeNoche });
  io.to(partidaId).emit('tiempo', noche.obtenerTiempo());
}

// Empieza la cuenta atrás de una partida: cada segundo resta 1 y avisa a todos.
// Cuando llega a 0, cambia de día a noche o al revés.
function empezarReloj(io, partidaId, noche) {
  // Si ya tiene reloj, no se crea otro
  if (relojesPorPartida.has(partidaId)) {
    return;
  }

  const reloj = setInterval(() => {
    console.log('tic', partidaId, noche.obtenerTiempo());   // la línea de prueba
    const segundos = noche.restarSegundo();
    if (segundos <= 0) {
      cambiarDeMomento(io, partidaId, noche);
    } else {
      io.to(partidaId).emit('tiempo', noche.obtenerTiempo());
    }
  }, 1000);

  relojesPorPartida.set(partidaId, reloj);
}

// Para la cuenta atrás de una partida (cuando ya no queda nadie)
function pararReloj(partidaId) {
  const reloj = relojesPorPartida.get(partidaId);
  if (reloj) {
    clearInterval(reloj);
    relojesPorPartida.delete(partidaId);
  }
}


function registrarPueblo(io) {
  io.on('connection', (socket) => {
    let jugador = null;
    let partidaId = null;
    let noche = null;

    function quitarJugador() {
      if (!jugador) return;

      const idPartida = partidaId;
      estado.quitarJugador(socket.id, idPartida);
      noche.quitarJugador(socket.id);
      io.to(idPartida).emit('jugadorSale', socket.id);
      jugador = null;

      if (estado.contarJugadores(idPartida) === 0) {
        estadosPorPartida.delete(idPartida);
        pararReloj(idPartida);
      }
    }

    socket.on('player:join', () => {
      if (jugador) return;

      if (
        !socket.data.partidaId ||
        !socket.data.partidaEmpezada ||
        !socket.data.nom ||
        !socket.data.skin
      ) {
        socket.emit('entradaRechazada', { motivo: 'partida-no-disponible' });
        return;
      }

      partidaId = String(socket.data.partidaId);
      jugador = estado.agregarJugador(
        socket.id,
        socket.data.nom,
        socket.data.skin,
        partidaId,
        socket.data.partidaMax,
      );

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

      socket.emit('bienvenida', {
        miId: socket.id,
        miCasa: jugador.casa,
        miPersonaje: jugador.personaje,
        jugadores: estado.listarJugadores(partidaId),
        esDeNoche: noche.obtenerEsDeNoche(),
      });

      // La cuenta atrás empieza con el primer jugador. Al que entra se le envía ya el tiempo.
      empezarReloj(io, partidaId, noche);
      socket.emit('tiempo', noche.obtenerTiempo());
      console.log('tic', partidaId, noche.obtenerTiempo());

      if (noche.hayRolesRepartidos()) {
        socket.emit('tuRol', {
          rol: noche.rolDe(socket.id),
          numeroDeLobo: noche.numeroDeLobo(socket.id),
        });
      }

      socket.to(partidaId).emit('jugadorNuevo', jugador);
    });

    socket.on('player:move', (datos) => {
      if (!jugador) return;

      const jugadorActualizado = estado.actualizarJugador(socket.id, datos, partidaId);
      if (jugadorActualizado) {
        socket.to(partidaId).emit('jugadorMovido', jugadorActualizado);
      }
    });

    // Tecla N: salta a la siguiente fase sin esperar (para hacer pruebas)
    socket.on('noche:cambiar', () => {
      if (!jugador) return;
      cambiarDeMomento(io, partidaId, noche);
    });

    socket.on('player:leave', quitarJugador);
    socket.on('disconnect', quitarJugador);
  });
}

module.exports = { registrarPueblo };
