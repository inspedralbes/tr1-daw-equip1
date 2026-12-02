// Roles y noche, guardados en memoria: si es de noche y quién es lobo.
// Los roles se guardan aquí y no en los datos del jugador, para que no se envíen a todos.

let esDeNoche = false;
let rolesRepartidos = false;

// Ids de los jugadores que son lobo
let lobos = [];

// Un lobo por cada 4 jugadores, como mínimo 1
function calcularLobos(numeroDeJugadores) {
    let numeroDeLobos = Math.floor(numeroDeJugadores / 4);
    if (numeroDeLobos < 1) {
        numeroDeLobos = 1;
    }
    return numeroDeLobos;
}

// Elige al azar qué jugadores son lobo. Recibe la lista de ids de los jugadores.
function repartirRoles(ids) {
    const candidatos = [...ids]; // copia, para no cambiar la lista original
    const numeroDeLobos = calcularLobos(ids.length);

    lobos = [];
    for (let i = 0; i < numeroDeLobos; i++) {
        // Posición al azar entre 0 y el número de candidatos - 1
        const posicion = Math.floor(Math.random() * candidatos.length);
        lobos.push(candidatos[posicion]);
        // Se quita de los candidatos para que no salga dos veces
        candidatos.splice(posicion, 1);
    }
    rolesRepartidos = true;
}

function hayRolesRepartidos() {
    return rolesRepartidos;
}

// Rol de un jugador: 'lobo', 'aldeano', o null si todavía no se han repartido
function rolDe(id) {
    if (!rolesRepartidos) {
        return null;
    }
    if (lobos.includes(id)) {
        return 'lobo';
    }
    return 'aldeano';
}

// Posición del jugador en la lista de lobos (0, 1...), o -1 si no es lobo.
// Sirve para que cada lobo aparezca en un punto distinto de la plaza.
function numeroDeLobo(id) {
    return lobos.indexOf(id);
}

// Pasa de día a noche o de noche a día. Devuelve si ahora es de noche.
function cambiarMomento() {
    esDeNoche = !esDeNoche;
    return esDeNoche;
}

function obtenerEsDeNoche() {
    return esDeNoche;
}

// Cuando se va un jugador, deja de ser lobo
function quitarJugador(id) {
    const posicion = lobos.indexOf(id);
    if (posicion !== -1) {
        lobos.splice(posicion, 1);
    }
}

// Vuelve a empezar: de día y sin roles. Se usa cuando no queda nadie.
function reiniciar() {
    esDeNoche = false;
    rolesRepartidos = false;
    lobos = [];
}

module.exports = {
    repartirRoles,
    hayRolesRepartidos,
    rolDe,
    numeroDeLobo,
    cambiarMomento,
    obtenerEsDeNoche,
    quitarJugador,
    reiniciar,
};