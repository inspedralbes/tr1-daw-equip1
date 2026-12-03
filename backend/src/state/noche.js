function crearEstadoNoche() {
  let esDeNoche = false;
  const roles = new Map();
  const numerosDeLobo = new Map();

  return {
    asignarRol: (id, rol, numeroDeLobo) => {
      if (rol !== 'lobo' && rol !== 'aldeano') return;
      roles.set(id, rol);
      if (rol === 'lobo') numerosDeLobo.set(id, numeroDeLobo);
      else numerosDeLobo.delete(id);
    },
    rolDe: (id) => roles.get(id) ?? null,
    numeroDeLobo: (id) => numerosDeLobo.get(id) ?? -1,
    cambiarMomento: () => {
      esDeNoche = !esDeNoche;
      return esDeNoche;
    },
    obtenerEsDeNoche: () => esDeNoche,
    quitarJugador: (id) => {
      roles.delete(id);
      numerosDeLobo.delete(id);
    },
  };
}

module.exports = { crearEstadoNoche };
