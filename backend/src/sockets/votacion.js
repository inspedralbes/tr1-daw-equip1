// Votación del pueblo. Todo el reloj lo lleva el servidor para que todos vean lo mismo.
//
// Un día entero se reparte así:
//   dia     -> no pasa nada (el primer día dura 55 s y los siguientes 115 s)
//   aviso   -> "Serás redirigido a la plaza", 5 s
//   debate  -> todos teletransportados a la plaza, quietos
//   votando -> se abre el desplegable para votar
//   resultado -> el más votado muere (mismo evento 'amanecer' que usan los lobos)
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

// Fases en las que los vivos tienen que estar quietos en la plaza
const FASES_EN_LA_PLAZA = ['debate', 'votando', 'resultado'];

// Una entrada por partida: { votos, fase, esElPrimerDia, temporizador, orden, finDeFase }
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
          orden: [],             // ids de los vivos en su sitio de la plaza
          finDeFase: 0,          // Date.now() en el que acaba la fase actual
        });
        empezarDia(io, partidaId);
        return;
      }

      // Si entra (o vuelve a entrar) a mitad de la votación, se le dice en qué fase estamos
      // para que también vaya a la plaza. Si no, se quedaría andando mientras los demás están quietos.
      const votacion = votaciones.get(partidaId);
      if (FASES_EN_LA_PLAZA.includes(votacion.fase)) {
        const segundos = Math.max(0, Math.ceil((votacion.finDeFase - Date.now()) / 1000));
        socket.emit('votacion:fase', { fase: votacion.fase, segundos, orden: votacion.orden });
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

// Jugadores de la partida que no están muertos
function listarVivos(partidaId) {
  return estado.listarJugadores(partidaId).filter((j) => !j.muerto);
}

// Cambia de fase: avisa a todos y programa la siguiente
function cambiarFase(io, partidaId, fase, segundos, extra, siguiente) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  votacion.fase = fase;
  votacion.finDeFase = Date.now() + segundos * 1000;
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
  // "orden" son los ids de los vivos: el primero va al sitio 0, el segundo al 1...
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;
  votacion.orden = listarVivos(partidaId).map((j) => j.id);
  cambiarFase(io, partidaId, 'debate', SEGUNDOS_DEBATE, { orden: votacion.orden }, abrirVotacion);
}

function abrirVotacion(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  votacion.votos.clear();
  const candidatos = listarVivos(partidaId).map((j) => ({ id: j.id, nom: j.nom }));
  // El orden se repite: así quien se haya perdido el debate también va a su sitio
  cambiarFase(io, partidaId, 'votando', SEGUNDOS_VOTO, { candidatos, orden: votacion.orden }, contarVotos);
}

function contarVotos(io, partidaId) {
  const votacion = votaciones.get(partidaId);
  if (!votacion) return;

  // Cuántos votos tiene cada jugador. Las abstenciones (null) no cuentan para nadie.
  const cuenta = new Map();
  for (const idVotado of votacion.votos.values()) {
    if (idVotado === null) {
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
    }
  }

  votacion.fase = 'resultado';
  votacion.finDeFase = Date.now() + SEGUNDOS_RESULTADO * 1000;
  io.to(partidaId).emit('votacion:resultado', { eliminado });
  votacion.temporizador = setTimeout(() => empezarNoche(io, partidaId), SEGUNDOS_RESULTADO * 1000);
}

// La noche ya está programada aparte: aquí solo se espera 30 s y vuelve el día
function empezarNoche(io, partidaId) {
  cambiarFase(io, partidaId, 'noche', SEGUNDOS_NOCHE, {}, empezarDia);
}

// Solo para los tests: borra todas las votaciones y sus relojes
function reiniciarVotaciones() {
  for (const votacion of votaciones.values()) clearTimeout(votacion.temporizador);
  votaciones.clear();
}

module.exports = { registrarVotacion, reiniciarVotaciones };