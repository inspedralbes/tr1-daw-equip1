// Votación del pueblo. Todo el reloj lo lleva el servidor para que todos vean lo mismo.
//
// Un día entero se reparte así:
//   dia     -> no pasa nada (el primer día dura 55 s y los siguientes 115 s)
//   aviso   -> "Serás redirigido a la plaza", 5 s
//   debate  -> todos teletransportados a la plaza, quietos
//   votando -> se abre el desplegable para votar
//   resultado -> se dice quién ha sido el más votado
//   (debate + votando + resultado = 60 s, el último minuto del día)
//   noche   -> 30 s de espera, aquí no se hace nada (la noche ya está programada aparte)
//
// Resumen: primer día = 55 + 5 + 60 = 2 min. Los demás días = 115 + 5 + 60 = 3 min.
const estado = require('../state/jugadores');

// Duraciones en segundos
const SEGUNDOS_ESPERA_PRIMER_DIA = 55;
const SEGUNDOS_ESPERA_DIA = 115;
const SEGUNDOS_AVISO = 5;
const SEGUNDOS_DEBATE = 35;
const SEGUNDOS_VOTO = 20;
const SEGUNDOS_RESULTADO = 5;
const SEGUNDOS_NOCHE = 30;

// Una entrada por partida: { votos, fase, esElPrimerDia, temporizador }
const votaciones = new Map();

function registrarVotacion(io) {
  io.on('connection', (socket) => {
    let partidaId = null;

    // Cuando un jugador entra al pueblo, si la partida no tenía votación, se arranca
    socket.on('player:join', () => {
      if (!socket.data.partidaId) return;
      partidaId = String(socket.data.partidaId);

      if (!votaciones.has(partidaId)) {
        votaciones.set(partidaId, {
          votos: new Map(),      // id del que vota -> id del votado
          fase: 'dia',
          esElPrimerDia: true,
          temporizador: null,
        });
        empezarDia(io, partidaId);
      }
    });

    // Un jugador envía su voto
    socket.on('votacion:votar', (idVotado) => {
      const votacion = votaciones.get(partidaId);
      if (!votacion || votacion.fase !== 'votando') return;
      if (idVotado === socket.id) return;               // no puedes votarte a ti mismo
      if (!estado.listarJugadores(partidaId).some((j) => j.id === idVotado)) return;

      votacion.votos.set(socket.id, idVotado);
    });

    // Si ya no queda nadie en la partida, se para el reloj
    const alSalir = () => {
      if (partidaId === null) return;
      if (estado.contarJugadores(partidaId) === 0) {
        const votacion = votaciones.get(partidaId);
        if (votacion) clearTimeout(votacion.temporizador);
        votaciones.delete(partidaId);
      }
      partidaId = null;
    };
    socket.on('player:leave', alSalir);
    socket.on('disconnect', alSalir);
  });
}

// Cambia de fase: avisa a todos y programa la siguiente
function cambiarFase(io, partidaId, fase, segundos, extra, siguiente) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  votacion.fase = fase;
  io.to(partidaId).emit('votacion:fase', { fase, segundos, ...extra });
  votacion.temporizador = setTimeout(() => siguiente(io, partidaId), segundos * 1000);
}

function empezarDia(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  // El primer día dura menos que los demás
  let segundos = SEGUNDOS_ESPERA_DIA;
  if (votacion.esElPrimerDia) {
    segundos = SEGUNDOS_ESPERA_PRIMER_DIA;
    votacion.esElPrimerDia = false;
  }
  cambiarFase(io, partidaId, 'dia', segundos, {}, avisarPlaza);
}

function avisarPlaza(io, partidaId) {
  cambiarFase(io, partidaId, 'aviso', SEGUNDOS_AVISO, {}, irAPlaza);
}

function irAPlaza(io, partidaId) {
  // "orden" son los ids de los jugadores: el primero va al sitio 0, el segundo al 1...
  const orden = estado.listarJugadores(partidaId).map((j) => j.id);
  cambiarFase(io, partidaId, 'debate', SEGUNDOS_DEBATE, { orden }, abrirVotacion);
}

function abrirVotacion(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  votacion.votos.clear();
  const candidatos = estado.listarJugadores(partidaId).map((j) => ({ id: j.id, nom: j.nom }));
  cambiarFase(io, partidaId, 'votando', SEGUNDOS_VOTO, { candidatos }, contarVotos);
}

function contarVotos(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  // Cuántos votos tiene cada jugador
  const cuenta = new Map();
  for (const idVotado of votacion.votos.values()) {
    cuenta.set(idVotado, (cuenta.get(idVotado) || 0) + 1);
  }

  // Busca el más votado. Si hay empate (o nadie ha votado), no hay ganador.
  let idGanador = null;
  let maximo = 0;
  let empate = false;
  for (const [id, total] of cuenta) {
    if (total > maximo) {
      maximo = total;
      idGanador = id;
      empate = false;
    } else if (total === maximo) {
      empate = true;
    }
  }

  let masVotado = null;
  if (idGanador !== null && !empate) {
    const jugador = estado.listarJugadores(partidaId).find((j) => j.id === idGanador);
    if (jugador) {
      // Aquí se conectará más adelante el estado de muerto
      masVotado = { id: jugador.id, nom: jugador.nom };
    }
  }

  votacion.fase = 'resultado';
  io.to(partidaId).emit('votacion:resultado', { masVotado });
  votacion.temporizador = setTimeout(() => empezarNoche(io, partidaId), SEGUNDOS_RESULTADO * 1000);
}

// La noche ya está programada aparte: aquí solo se espera 30 s y vuelve el día
function empezarNoche(io, partidaId) {
  cambiarFase(io, partidaId, 'noche', SEGUNDOS_NOCHE, {}, empezarDia);
}

module.exports = { registrarVotacion };