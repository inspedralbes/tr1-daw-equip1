// jugadores.js — La lista de jugadores conectados (se guarda en memoria).

const SKINS_DISPONIBLES = require('./skins');

const partidas = new Map();

function estadoDePartida(partidaId) {
  let partida = partidas.get(partidaId);
  if (!partida) {
    partida = { casas: Array(8).fill(null), jugadores: new Map() };
    partidas.set(partidaId, partida);
  }
  return partida;
}

function agregarJugador(id, nom, personaje, partidaId, maxJugadores = 8) {
  if (!SKINS_DISPONIBLES.includes(personaje)) {
    return false;
  }

  const partida = estadoDePartida(partidaId);
  const casasDisponibles = [];
  for (let casa = 0; casa < Math.min(maxJugadores, partida.casas.length); casa += 1) {
    if (partida.casas[casa] === null) {
      casasDisponibles.push(casa);
    }
  }

  if (casasDisponibles.length === 0) {
    return null;
  }

  if (listarJugadores(partidaId).some((jugador) => jugador.personaje === personaje)) {
    return false;
  }

  const casa = casasDisponibles[Math.floor(Math.random() * casasDisponibles.length)];
  const jugador = {
    id,
    nom,
    casa,
    personaje,
    x: null,
    y: null,
    dir: 'abajo',
    andando: false,
    forma: 'aldeano',
    durmiendo: false,
    posicionFija: false,
  };
  partida.casas[casa] = id;
  partida.jugadores.set(id, jugador);
  return jugador;
}

function actualizarJugador(id, datos, partidaId) {
  const jugador = partidas.get(partidaId)?.jugadores.get(id);

  if (jugador === undefined) {
    return null;
  }
  if (jugador.posicionFija) {
    return null;
  }

  jugador.x = datos.x;
  jugador.y = datos.y;
  jugador.dir = datos.dir;
  jugador.andando = datos.andando;
  jugador.forma = datos.forma;
  jugador.durmiendo = datos.durmiendo;

  return jugador;
}

function fijarPosicionJugador(id, partidaId, datos) {
  const jugador = partidas.get(partidaId)?.jugadores.get(id);
  if (jugador === undefined) {
    return null;
  }

  jugador.x = datos.x;
  jugador.y = datos.y;
  jugador.dir = datos.dir;
  jugador.andando = false;
  jugador.forma = 'aldeano';
  jugador.durmiendo = false;
  jugador.posicionFija = true;
  return jugador;
}

function liberarPosicionesFijas(partidaId) {
  for (const jugador of listarJugadores(partidaId)) {
    jugador.posicionFija = false;
  }
}

function quitarJugador(id, partidaId) {
  const partida = partidas.get(partidaId);
  const jugador = partida?.jugadores.get(id);

  if (jugador === undefined) {
    return 0;
  }

  partida.casas[jugador.casa] = null;
  partida.jugadores.delete(id);
  const quedan = partida.jugadores.size;
  if (quedan === 0) {
    partidas.delete(partidaId);
  }
  return quedan;
}

function listarJugadores(partidaId) {
  const lista = [];
  for (const jugador of partidas.get(partidaId)?.jugadores.values() ?? []) {
    lista.push(jugador);
  }
  return lista;
}

function contarJugadores(partidaId) {
  return partidas.get(partidaId)?.jugadores.size ?? 0;
}

module.exports = {
  agregarJugador,
  actualizarJugador,
  fijarPosicionJugador,
  liberarPosicionesFijas,
  quitarJugador,
  listarJugadores,
  contarJugadores,
};