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
  const casa = partida.casas.findIndex((jugadorId) => jugadorId === null);

  if (casa === -1 || casa >= maxJugadores) {
    return null;
  }

  if (listarJugadores(partidaId).some((jugador) => jugador.personaje === personaje)) {
    return false;
  }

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

  jugador.x = datos.x;
  jugador.y = datos.y;
  jugador.dir = datos.dir;
  jugador.andando = datos.andando;
  jugador.forma = datos.forma;
  jugador.durmiendo = datos.durmiendo;

  return jugador;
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
  quitarJugador,
  listarJugadores,
  contarJugadores,
};