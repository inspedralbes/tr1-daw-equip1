const DURACION_RECUPERACION_MS = 120_000;
const limpiezasPendientes = new Map();
const RAZONES_RECUPERABLES = new Set([
  'ping timeout',
  'transport close',
  'transport error',
]);

function programarLimpieza(socketId, limpiar) {
  let limpiezas = limpiezasPendientes.get(socketId);
  if (!limpiezas) {
    limpiezas = new Set();
    limpiezasPendientes.set(socketId, limpiezas);
  }

  const temporizador = setTimeout(() => {
    limpiezas.delete(temporizador);
    if (limpiezas.size === 0) {
      limpiezasPendientes.delete(socketId);
    }
    limpiar();
  }, DURACION_RECUPERACION_MS);
  if (typeof temporizador.unref === 'function') {
    temporizador.unref();
  }
  limpiezas.add(temporizador);
}

function cancelarLimpieza(socketId) {
  const limpiezas = limpiezasPendientes.get(socketId);
  if (!limpiezas) return;

  for (const temporizador of limpiezas) {
    clearTimeout(temporizador);
  }
  limpiezasPendientes.delete(socketId);
}

function esDesconexionRecuperable(razon) {
  return RAZONES_RECUPERABLES.has(razon);
}

module.exports = {
  DURACION_RECUPERACION_MS,
  programarLimpieza,
  cancelarLimpieza,
  esDesconexionRecuperable,
};
