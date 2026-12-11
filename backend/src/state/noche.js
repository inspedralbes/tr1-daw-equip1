// Duración de cada fase, en segundos
const DURACION_PRIMER_DIA = 120;
const DURACION_DIA = 180;
const DURACION_NOCHE = 30;

function crearEstadoNoche() {
    let esDeNoche = false;
    const roles = new Map(); // id del jugador → 'lobo' o 'aldeano'
    const numerosDeLobo = new Map(); // id del lobo → 0, 1... (su punto de salida en la plaza)

    let dia = 1;
    let segundosRestantes = DURACION_PRIMER_DIA;
    // Votos de esta noche: id del lobo → id de la víctima (null si se abstiene)
    let votos = new Map();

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

    // Ids de todos los jugadores que tienen el rol de lobo
    function obtenerLobos() {
        const lobos = [];
        for (const [id, rol] of roles) {
            if (rol === 'lobo') {
                lobos.push(id);
            }
        }
        return lobos;
    }

    // Un lobo elige víctima. Con victimaId = null se abstiene.
    function votar(loboId, victimaId) {
        votos.set(loboId, victimaId);
    }

    // Borra los votos (al empezar y al acabar la noche)
    function borrarVotos() {
        votos = new Map();
    }

    // Qué ha decidido un lobo: undefined si aún no ha votado, null si se abstiene, o el id de la víctima
    function votoDe(loboId) {
        return votos.get(loboId);
    }

    // Víctima de la noche: solo hay una si TODOS los lobos vivos han votado a la misma persona.
    // Si alguno no ha votado, se abstiene o elige a otra, devuelve null (no muere nadie).
    // lobosVivos: lista de ids de los lobos que siguen vivos (los muertos ya no votan)
    function victimaDeLaNoche(lobosVivos) {
        let victima = null;
        for (const lobo of lobosVivos) {
            const voto = votos.get(lobo);
            if (voto === undefined || voto === null) {
                return null;
            }
            if (victima === null) {
                victima = voto;
            } else if (voto !== victima) {
                return null;
            }
        }
        return victima;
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
        ponerSegundos: (segundos) => { segundosRestantes = segundos; }, // tecla V de los testers
        obtenerTiempo,
        obtenerEsDeNoche: () => esDeNoche,
        obtenerLobos,
        votar,
        borrarVotos,
        votoDe,
        victimaDeLaNoche,
        quitarJugador: (id) => {
            roles.delete(id);
            numerosDeLobo.delete(id);
            votos.delete(id);
        },
    };
}

module.exports = { crearEstadoNoche };