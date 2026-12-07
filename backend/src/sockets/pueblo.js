const estado = require('../state/jugadores');
const { crearEstadoNoche } = require('../state/noche');

const estadosPorPartida = new Map();
// Reloj (setInterval) de cada partida
const relojesPorPartida = new Map();

function obtenerEstadoNoche(partidaId) {
    let noche = estadosPorPartida.get(partidaId);
    if (!noche) {
        noche = crearEstadoNoche();
        estadosPorPartida.set(partidaId, noche);
    }
    return noche;
}

// Busca un jugador de la partida por su id. Si no está, devuelve null.
function buscarJugador(partidaId, id) {
    for (const jugador of estado.listarJugadores(partidaId)) {
        if (jugador.id === id) {
            return jugador;
        }
    }
    return null;
}

// Ids de los lobos de la partida que siguen vivos
function lobosVivos(partidaId, noche) {
    const vivos = [];
    for (const loboId of noche.obtenerLobos()) {
        const lobo = buscarJugador(partidaId, loboId);
        if (lobo !== null && !lobo.muerto) {
            vivos.push(loboId);
        }
    }
    return vivos;
}

// Manda a cada lobo cómo va la votación de la manada:
// [{ id, nom, decision: 'pensando' | 'abstenerse' | 'atacar', victima: nombre o null }]
function enviarVotosALosLobos(io, partidaId, noche) {
    const lista = [];
    for (const loboId of noche.obtenerLobos()) {
        const lobo = buscarJugador(partidaId, loboId);
        // Los lobos que no están o que han muerto no salen en la lista
        if (lobo === null || lobo.muerto) {
            continue;
        }
        const voto = noche.votoDe(loboId);
        let decision = 'atacar';
        let victima = null;
        if (voto === undefined) {
            decision = 'pensando';
        } else if (voto === null) {
            decision = 'abstenerse';
        } else {
            const elegido = buscarJugador(partidaId, voto);
            if (elegido !== null) {
                victima = elegido.nom;
            }
        }
        lista.push({ id: loboId, nom: lobo.nom, decision: decision, victima: victima });
    }

    for (const loboId of noche.obtenerLobos()) {
        io.to(loboId).emit('votos', lista);
    }
}
// Cambia de día a noche o al revés y avisa a todos los de la partida.
// La primera noche se reparten los roles. Al acabar la noche muere la víctima de los lobos, si la hay.
function cambiarDeMomento(io, partidaId, noche) {
    if (!noche.hayRolesRepartidos()) {
        const ids = estado.listarJugadores(partidaId).map((conectado) => conectado.id);
        noche.repartirRoles(ids);
        for (const id of ids) {
            io.to(id).emit('tuRol', {
                rol: noche.rolDe(id),
                numeroDeLobo: noche.numeroDeLobo(id),
            });
        }
    }

    // Si se está acabando la noche, se mira si los lobos se han puesto de acuerdo
    let muerto = null;
    if (noche.obtenerEsDeNoche()) {
        const victima = buscarJugador(partidaId, noche.victimaDeLaNoche(lobosVivos(partidaId, noche)));
        if (victima !== null) {
            victima.muerto = true;
            muerto = { id: victima.id, nom: victima.nom };
        }
    }
    noche.borrarVotos();

    const esDeNoche = noche.cambiarMomento();
    io.to(partidaId).emit('momento', { esDeNoche });
    io.to(partidaId).emit('tiempo', noche.obtenerTiempo());

    if (esDeNoche) {
        enviarVotosALosLobos(io, partidaId, noche); // empieza la votación: todos «pensando»
    } else {
        io.to(partidaId).emit('amanecer', { muerto: muerto }); // muerto es null si no ha muerto nadie
    }
}

// Empieza la cuenta atrás de una partida: cada segundo resta 1 y avisa a todos.
// Cuando llega a 0, cambia de día a noche o al revés.
function empezarReloj(io, partidaId, noche) {
    // Si ya tiene reloj, no se crea otro
    if (relojesPorPartida.has(partidaId)) {
        return;
    }

    const reloj = setInterval(() => {
        const segundos = noche.restarSegundo();
        if (segundos <= 0) {
            cambiarDeMomento(io, partidaId, noche);
        } else {
            io.to(partidaId).emit('tiempo', noche.obtenerTiempo());
        }
    }, 1000);

    relojesPorPartida.set(partidaId, reloj);
}

// Para la cuenta atrás de una partida (cuando ya no queda nadie)
function pararReloj(partidaId) {
    const reloj = relojesPorPartida.get(partidaId);
    if (reloj) {
        clearInterval(reloj);
        relojesPorPartida.delete(partidaId);
    }
}

function registrarPueblo(io) {
    io.on('connection', (socket) => {
        let jugador = null;
        let partidaId = null;
        let noche = null;

        function quitarJugador() {
            if (!jugador) return;

            const idPartida = partidaId;
            estado.quitarJugador(socket.id, idPartida);
            noche.quitarJugador(socket.id);
            io.to(idPartida).emit('jugadorSale', socket.id);
            jugador = null;

            if (estado.contarJugadores(idPartida) === 0) {
                estadosPorPartida.delete(idPartida);
                pararReloj(idPartida);
            }
        }

        socket.on('player:join', () => {
            if (jugador) return;

            if (!socket.data.partidaId ||
                !socket.data.partidaEmpezada ||
                !socket.data.nom ||
                !socket.data.skin
            ) {
                socket.emit('entradaRechazada', { motivo: 'partida-no-disponible' });
                return;
            }

            partidaId = String(socket.data.partidaId);
            jugador = estado.agregarJugador(
                socket.id,
                socket.data.nom,
                socket.data.skin,
                partidaId,
                socket.data.partidaMax,
            );

            if (jugador === null) {
                socket.emit('salaLlena');
                partidaId = null;
                return;
            }
            if (jugador === false) {
                jugador = null;
                partidaId = null;
                socket.emit('personajeNoDisponible');
                return;
            }
            noche = obtenerEstadoNoche(partidaId);

            socket.emit('bienvenida', {
                miId: socket.id,
                miCasa: jugador.casa,
                miPersonaje: jugador.personaje,
                jugadores: estado.listarJugadores(partidaId),
                esDeNoche: noche.obtenerEsDeNoche(),
            });

            // La cuenta atrás empieza con el primer jugador. Al que entra se le envía ya el tiempo.
            empezarReloj(io, partidaId, noche);
            socket.emit('tiempo', noche.obtenerTiempo());

            if (noche.hayRolesRepartidos()) {
                socket.emit('tuRol', {
                    rol: noche.rolDe(socket.id),
                    numeroDeLobo: noche.numeroDeLobo(socket.id),
                });
            }

            // Si entra un lobo de noche, que vea cómo va la votación
            if (noche.obtenerEsDeNoche()) {
                enviarVotosALosLobos(io, partidaId, noche);
            }

            socket.to(partidaId).emit('jugadorNuevo', jugador);
        });

        socket.on('player:move', (datos) => {
            if (!jugador) return;

            const jugadorActualizado = estado.actualizarJugador(socket.id, datos, partidaId);
            if (jugadorActualizado) {
                socket.to(partidaId).emit('jugadorMovido', jugadorActualizado);
            }
        });

        // Tecla N: salta a la siguiente fase sin esperar (para hacer pruebas)
        socket.on('noche:cambiar', () => {
            if (!jugador) return;
            cambiarDeMomento(io, partidaId, noche);
        });

        // Tecla M: me muero sin esperar a los lobos (para hacer pruebas)
        socket.on('prueba:morir', () => {
            if (!jugador) return;
            jugador.muerto = true;
            // Los demás reciben mis datos con muerto = true y dejan de verme
            socket.to(partidaId).emit('jugadorMovido', jugador);
        });

        // Un lobo vota a quién atacar esta noche: { victimaId } (null = se abstiene)
        socket.on('lobo:votar', (datos) => {
            if (!jugador) return;
            // Solo pueden votar los lobos vivos, y solo de noche
            if (!noche.obtenerEsDeNoche() || noche.rolDe(socket.id) !== 'lobo' || jugador.muerto) {
                return;
            }

            const victimaId = datos.victimaId;
            if (victimaId !== null) {
                // La víctima tiene que existir, estar viva y no ser un lobo
                const victima = buscarJugador(partidaId, victimaId);
                if (victima === null || victima.muerto || noche.rolDe(victimaId) === 'lobo') {
                    return;
                }
            }

            noche.votar(socket.id, victimaId);
            enviarVotosALosLobos(io, partidaId, noche);
        });

        socket.on('player:leave', quitarJugador);
        socket.on('disconnect', quitarJugador);
    });
}

module.exports = { registrarPueblo };