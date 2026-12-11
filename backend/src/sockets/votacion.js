// Las fases de votación se sincronizan con el reloj de pueblo.js.
// Aviso: a 1:10 del final del día; plaza: a 1:00; votación: a 0:20.
const estado = require('../state/jugadores');
const { comprobarFinDePartida } = require('./pueblo');

const SEGUNDOS_AVISO_EMPIEZA = 70;
const SEGUNDOS_DEBATE_EMPIEZA = 60;
const SEGUNDOS_VOTO_EMPIEZA = 20;
const SEGUNDOS_AVISO = 10;
const SEGUNDOS_DEBATE = 40;
const SEGUNDOS_VOTO = 20;

const CENTRO_PLAZA = { x: 560, y: 392 };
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

// Una entrada por partida: { votos, fase, dia, segundosDia, ordenDebate }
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
          votos: new Map(), // id del que vota -> id del votado
          fase: 'dia',
          dia: null,
          segundosDia: null,
          ordenDebate: [],
        });
      } else {
        const votacion = votaciones.get(partidaId);
        if (votacion.fase === 'aviso') {
          socket.emit('votacion:fase', {
            fase: 'aviso',
            segundos: Math.max(0, votacion.segundosDia - SEGUNDOS_DEBATE_EMPIEZA),
          });
        } else if (votacion.fase === 'debate') {
          const orden = actualizarOrdenDebate(votacion, partidaId);
          const segundos = Math.max(0, votacion.segundosDia - SEGUNDOS_VOTO_EMPIEZA);
          teletransportarJugadores(io, partidaId, orden);
          socket.emit('votacion:fase', { fase: 'debate', segundos, orden });
          socket.to(partidaId).emit('votacion:fase', { fase: 'debate', segundos, orden });
        } else if (votacion.fase === 'votando') {
          // Quien vuelve a entrar en plena votación también tiene que estar en la plaza
          teletransportarJugadores(io, partidaId, actualizarOrdenDebate(votacion, partidaId));
          const candidatos = listarVivos(partidaId).map((j) => ({ id: j.id, nom: j.nom }));
          socket.emit('votacion:fase', {
            fase: 'votando',
            segundos: votacion.segundosDia,
            candidatos,
          });
        }
      }
    });

    // Un jugador envía su voto: el id del votado, o null si se abstiene
    socket.on('votacion:votar', (idVotado) => {
      const votacion = votaciones.get(partidaId);
      if (!votacion || votacion.fase !== 'votando') return;

      const vivos = listarVivos(partidaId);
      if (!vivos.some((j) => j.id === socket.id)) return; // un muerto no vota

      // Si no se abstiene, tiene que votar a otro jugador vivo
      if (idVotado !== null) {
        if (idVotado === socket.id) return;               // no puedes votarte a ti mismo
        if (!vivos.some((j) => j.id === idVotado)) return;
      }

      votacion.votos.set(socket.id, idVotado);
    });

    // Si ya no queda nadie en la partida, se para el reloj
    const alSalir = () => {
      if (partidaId === null) return;
      if (estado.contarJugadores(partidaId) === 0) {
        votaciones.delete(partidaId);
      }
      partidaId = null;
    };
    socket.on('player:leave', alSalir);
    socket.on('disconnect', alSalir);
  });

  return (partidaId, tiempo) => actualizarFase(io, partidaId, tiempo);
}

// Jugadores de la partida que no están muertos
function listarVivos(partidaId) {
  return estado.listarJugadores(partidaId).filter((j) => !j.muerto);
}

function actualizarOrdenDebate(votacion, partidaId) {
  const idsVivos = listarVivos(partidaId).map((jugador) => jugador.id);
  const vivos = new Set(idsVivos);
  const orden = [...votacion.ordenDebate];
  const asignados = new Set(orden.filter((id) => vivos.has(id)));

  for (let indice = 0; indice < orden.length; indice += 1) {
    if (vivos.has(orden[indice])) continue;

    const nuevoId = idsVivos.find((id) => !asignados.has(id));
    if (nuevoId === undefined) continue;

    orden[indice] = nuevoId;
    asignados.add(nuevoId);
  }

  for (const id of idsVivos) {
    if (!asignados.has(id)) {
      orden.push(id);
      asignados.add(id);
    }
  }

  votacion.ordenDebate = orden;
  return orden;
}

// Cambia la fase de votación sin crear otro reloj.
function cambiarFase(io, partidaId, fase, segundos, extra = {}) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  if (fase === 'dia' || fase === 'noche') {
    estado.liberarPosicionesFijas(partidaId);
  }
  votacion.fase = fase;
  if (fase === 'debate') {
    votacion.ordenDebate = [...extra.orden];
  }
  io.to(partidaId).emit('votacion:fase', { fase, segundos, ...extra });
}

function teletransportarJugadores(io, partidaId, orden) {
  orden.forEach((id, indice) => {
    const punto = PUNTOS_PLAZA[indice];
    if (!punto) return;

    const dx = CENTRO_PLAZA.x - punto.x;
    const dy = CENTRO_PLAZA.y - punto.y;
    const dir = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'derecha' : 'izquierda')
      : (dy > 0 ? 'abajo' : 'arriba');
    const jugador = estado.fijarPosicionJugador(id, partidaId, {
      x: punto.x,
      y: punto.y,
      dir,
    });

    if (jugador) {
      io.to(partidaId).emit('jugadorMovido', jugador);
    }
  });
}

function actualizarFase(io, partidaId, tiempo) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return false;

  if (tiempo.esDeNoche) {
    votacion.segundosDia = null;
    if (votacion.fase !== 'noche') {
      cambiarFase(io, partidaId, 'noche', tiempo.segundos);
    }
    return false;
  }

  votacion.segundosDia = tiempo.segundos;
  if (votacion.dia !== tiempo.dia) {
    votacion.dia = tiempo.dia;
    votacion.votos.clear();
    votacion.ordenDebate = [];
    cambiarFase(io, partidaId, 'dia', tiempo.segundos);
  }

  if (tiempo.segundos === SEGUNDOS_AVISO_EMPIEZA) {
    cambiarFase(io, partidaId, 'aviso', SEGUNDOS_AVISO);
  } else if (tiempo.segundos === SEGUNDOS_DEBATE_EMPIEZA) {
    const orden = actualizarOrdenDebate(votacion, partidaId);
    teletransportarJugadores(io, partidaId, orden);
    cambiarFase(io, partidaId, 'debate', SEGUNDOS_DEBATE, { orden });
  } else if (tiempo.segundos === SEGUNDOS_VOTO_EMPIEZA) {
    abrirVotacion(io, partidaId);
  } else if (tiempo.segundos === 0) {
    return contarVotos(io, partidaId);
  }

  return false;
}

function abrirVotacion(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  votacion.votos.clear();
  const candidatos = listarVivos(partidaId).map((j) => ({ id: j.id, nom: j.nom }));
  cambiarFase(io, partidaId, 'votando', SEGUNDOS_VOTO, { candidatos });
}

function contarVotos(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion || votacion.fase !== 'votando') return false;

  // Cuántos votos tiene cada jugador. Las abstenciones (null) no cuentan para nadie.
  // El voto de quien se ha ido sí cuenta, pero los votos A quien se ha ido no:
  // si no, el más votado podría ser alguien que ya no está y no se expulsaría a nadie.
  const idsVivos = new Set(listarVivos(partidaId).map((j) => j.id));
  const cuenta = new Map();
  for (const idVotado of votacion.votos.values()) {
    if (idVotado === null || !idsVivos.has(idVotado)) {
      continue;
    }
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

  let eliminado = null;
  if (idGanador !== null && !empate) {
    const jugador = listarVivos(partidaId).find((j) => j.id === idGanador);
    if (jugador) {
      // Igual que cuando los lobos matan en pueblo.js: se marca como muerto y se manda
      // el evento 'amanecer' con { muerto }. El cliente (alAmanecer en useRealtime.js)
      // ya sabe convertir a ese jugador en fantasma. "porVotacion" evita el cartel de amanecer.
      jugador.muerto = true;
      eliminado = { id: jugador.id, nom: jugador.nom };
      io.to(partidaId).emit('amanecer', { muerto: eliminado, porVotacion: true });
      io.to(partidaId).emit('chat:mensaje', {
        tipo: 'sistema',
        text: `${jugador.nom} ha sido expulsado por votación`,
      });
    }
  }

  votacion.fase = 'resultado';
  io.to(partidaId).emit('votacion:resultado', { eliminado });
  const partidaTerminada = eliminado !== null && comprobarFinDePartida(io, partidaId);
  if (partidaTerminada) {
    votaciones.delete(partidaId);
  }
  return partidaTerminada;
}

module.exports = { registrarVotacion };