// jugadores.js — La lista de jugadores conectados (se guarda en memoria).

const MAX_JUGADORES = 8;
const SKINS_DISPONIBLES = require('./skins');
const PERSONAJES_POR_CASA = [
  'tu',
  'marta',
  'pol',
  'laia',
  'iker',
  'nora',
  'alex',
  'julia',
];

// Las 8 casas. Cada hueco tiene el id del jugador que vive ahí, o null si está libre.
const casas = [null, null, null, null, null, null, null, null];

// Los jugadores conectados. Clave: id del jugador. Valor: sus datos.
const jugadores = new Map();

function agregarJugador(id, nom, personaje) {
  // Buscar la primera casa libre
  const casa = casas.indexOf(null);

  // Si no hay ninguna libre, no cabe
  if (casa === -1) {
    return null;
  }

  const personajeElegido = personaje === undefined
    ? PERSONAJES_POR_CASA[casa]
    : personaje;
  if (!SKINS_DISPONIBLES.includes(personajeElegido)) {
    return false;
  }
  if (listarJugadores().some(jugador => jugador.personaje === personajeElegido)) {
    return false;
  }

  // Ocupar la casa
  casas[casa] = id;

  // Crear el jugador y guardarlo
  const jugador = {
    id: id,
    nom: nom,
    casa: casa,
    personaje: personajeElegido,
    x: null,
    y: null,
    dir: 'abajo',
    andando: false,
    forma: 'aldeano',
    durmiendo: false,
  };
  jugadores.set(id, jugador);

  return jugador;
}

function actualizarJugador(id, datos) {
  const jugador = jugadores.get(id);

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

function quitarJugador(id) {
  const jugador = jugadores.get(id);

  if (jugador === undefined) {
    return;
  }

  // Dejar su casa libre y borrarlo de la lista
  casas[jugador.casa] = null;
  jugadores.delete(id);
}

function listarJugadores() {
  const lista = [];
  for (const jugador of jugadores.values()) {
    lista.push(jugador);
  }
  return lista;
}

function contarJugadores() {
  return jugadores.size;
}

module.exports = {
  agregarJugador,
  actualizarJugador,
  quitarJugador,
  listarJugadores,
  contarJugadores,
};