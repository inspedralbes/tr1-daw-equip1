// pueblo.js — La sala del pueblo: da una casa a cada jugador y reenvía las posiciones.
const estado = require('./jugadores');

function registrarPueblo(io) {
  io.on('connection', (socket) => {
    // 1. Leer el nombre que manda el juego.
    // El lobby (socket.js) también se conecta a este servidor pero no manda nombre:
    // ese socket no es un jugador del pueblo, así que lo ignoramos.
    let nom = socket.handshake.query.nom;
    if (nom === undefined) {
      return;
    }
    if (nom === '') {
      nom = 'Anónimo';
    }

    // Validar el nombre (de 2 a 15 caracteres)
    nom = String(nom).trim();
    if (nom.length < 2 || nom.length > 15) {
      socket.emit('entradaRechazada', { motivo: 'nom-invalid' });
      socket.disconnect();
      return;
    }

    // El color del avatar. Si no viene, un gris por defecto.
    let avatar = socket.handshake.query.avatar;
    if (avatar === undefined || avatar === '') {
      avatar = '#888888';
    }

    // Validar el avatar (un color hexadecimal, p. ej. #c0392b)
    if (!/^#[0-9a-fA-F]{6}$/.test(avatar)) {
      socket.emit('entradaRechazada', { motivo: 'avatar-invalid' });
      socket.disconnect();
      return;
    }

    // 2. Apuntarlo en la lista
    const jugador = estado.agregarJugador(socket.id, nom, avatar);

    // Si no cabe, avisarle y desconectarlo
    if (jugador === null) {
      socket.emit('salaLlena');
      socket.disconnect();
      return;
    }

    // Entrar en el grupo "pueblo": solo los jugadores del juego reciben el chat
    socket.join('pueblo');

    console.log('Entra ' + nom + ' en la casa ' + jugador.casa);

    // 3. Al que entra: su casa y la lista de todos
    socket.emit('bienvenida', {
      miId: socket.id,
      miCasa: jugador.casa,
      jugadores: estado.listarJugadores(),
    });

    // 4. A los demás: que ha llegado alguien
    socket.broadcast.emit('jugadorNuevo', jugador);

    // 5. Cuando se mueve
    socket.on('mover', (datos) => {
      const jugadorActualizado = estado.actualizarJugador(socket.id, datos);
      socket.broadcast.emit('jugadorMovido', jugadorActualizado);
    });

        // 5b. Chat: un mensaje de texto para todos los jugadores del pueblo
    socket.on('chat:enviar', (text) => {
      if (typeof text !== 'string') {
        return;
      }
      text = text.trim().slice(0, 200);
      if (text === '') {
        return;
      }
      io.to('pueblo').emit('chat:mensaje', { id: socket.id, nom: nom, avatar: avatar, text: text });
    });

    // 6. Cuando se va
    socket.on('disconnect', () => {
      estado.quitarJugador(socket.id);
      io.emit('jugadorSale', socket.id);
      console.log('Sale ' + nom);
    });
  });
}

module.exports = { registrarPueblo };