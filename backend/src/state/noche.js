function crearEstadoNoche() {
  let esDeNoche = false;
  let rolesRepartidos = false;
  let lobos = [];

  function repartirRoles(ids) {
    const candidatos = [...ids];
    const numeroDeLobos = Math.max(1, Math.floor(ids.length / 4));
    lobos = [];
    for (let i = 0; i < numeroDeLobos; i++) {
      const posicion = Math.floor(Math.random() * candidatos.length);
      lobos.push(candidatos.splice(posicion, 1)[0]);
    }
    rolesRepartidos = true;
  }

  return {
    repartirRoles,
    hayRolesRepartidos: () => rolesRepartidos,
    rolDe: (id) => !rolesRepartidos ? null : lobos.includes(id) ? 'lobo' : 'aldeano',
    numeroDeLobo: (id) => lobos.indexOf(id),
    cambiarMomento: () => {
      esDeNoche = !esDeNoche;
      return esDeNoche;
    },
    obtenerEsDeNoche: () => esDeNoche,
    quitarJugador: (id) => {
      const posicion = lobos.indexOf(id);
      if (posicion !== -1) lobos.splice(posicion, 1);
    },
  };
}

module.exports = { crearEstadoNoche };
