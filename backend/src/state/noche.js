// Duración de cada fase, en segundos
const DURACION_PRIMER_DIA = 120;
const DURACION_DIA = 180;
const DURACION_NOCHE = 30;

function crearEstadoNoche() {
  let esDeNoche = false;
  const roles = new Map();
  const numerosDeLobo = new Map();

  let dia = 1;
  let segundosRestantes = DURACION_PRIMER_DIA;

  // Cuánto dura la fase actual: la noche 30 s, el primer día 2 min y los demás días 3 min
  function duracionDeLaFase() {
    if (esDeNoche) {
      return DURACION_NOCHE;
    }
    if (dia === 1) {
      return DURACION_PRIMER_DIA;
    }
    return DURACION_DIA;
  }

  // Pasa de día a noche o de noche a día. Al amanecer empieza un día nuevo.
  function cambiarMomento() {
    esDeNoche = !esDeNoche;
    if (!esDeNoche) {
      dia = dia + 1;
    }
    segundosRestantes = duracionDeLaFase();
    return esDeNoche;
  }

  // Resta un segundo a la cuenta atrás y devuelve cuántos quedan
  function restarSegundo() {
    segundosRestantes = segundosRestantes - 1;
    return segundosRestantes;
  }

  // Todo lo que necesita saber el cliente para el reloj
  function obtenerTiempo() {
    return {
      segundos: segundosRestantes,
      duracion: duracionDeLaFase(),
      esDeNoche: esDeNoche,
      dia: dia,
    };
  }

  return {
    asignarRol: (id, rol, numeroDeLobo) => {
      if (rol !== 'lobo' && rol !== 'aldeano') return;
      roles.set(id, rol);
      if (rol === 'lobo') numerosDeLobo.set(id, numeroDeLobo);
      else numerosDeLobo.delete(id);
    },
    rolDe: (id) => roles.get(id) ?? null,
    numeroDeLobo: (id) => numerosDeLobo.get(id) ?? -1,
    cambiarMomento,
    restarSegundo,
    obtenerTiempo,
    obtenerEsDeNoche: () => esDeNoche,
    quitarJugador: (id) => {
      roles.delete(id);
      numerosDeLobo.delete(id);
    },
  };
}

module.exports = { crearEstadoNoche };
