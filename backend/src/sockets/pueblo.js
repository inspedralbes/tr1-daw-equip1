const estado = require('../state/jugadores');
const { crearEstadoNoche } = require('../state/noche');

const estadosPorPartida = new Map();

function obtenerEstadoNoche(partidaId) {
  let noche = estadosPorPartida.get(partidaId);
  if (!noche) {
    noche = crearEstadoNoche();
    estadosPorPartida.set(partidaId, noche);
  }
  return noche;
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

    socket.on('noche:cambiar', () => {
      if (!jugador) return;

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
    });

    socket.on('player:leave', quitarJugador);
    socket.on('disconnect', quitarJugador);
  });
}

module.exports = {
    registrarPueblo,
    obtenerEstadoNoche
};