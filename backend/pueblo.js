// Eventos de Socket.IO del pueblo:
//   player:join: un jugador entra
//   player:move: un jugador se mueve
//   noche:cambiar: un jugador pide pasar de día a noche o al revés
//   disconnect: un jugador se va (Socket.IO lo envía solo)
const estado = require('./jugadores');
const rolesYNoche = require('./rolesYNoche');

function registrarPueblo(io) {
    // Envía a un jugador, y solo a él, su rol
    function enviarRol(id) {
        io.to(id).emit('tuRol', {
            rol: rolesYNoche.rolDe(id),
            numeroDeLobo: rolesYNoche.numeroDeLobo(id),
        });
    }

    io.on('connection', (socket) => {
        // Vale null hasta que la conexión envía player:join
        let jugador = null;

        socket.on('player:join', (datos) => {
            // Si ya ha entrado, no se hace nada
            if (jugador !== null) {
                return;
            }

            // El nombre viene en los datos. Si no viene, "Anónimo".
            let nom = 'Anónimo';
            if (datos && datos.nom) {
                nom = datos.nom;
            }

            // Se guarda en la lista con una casa libre
            jugador = estado.agregarJugador(socket.id, nom);

            // Si no hay casa libre, se le avisa
            if (jugador === null) {
                socket.emit('salaLlena');
                return;
            }

            console.log('player:join: ' + nom + ' en la casa ' + jugador.casa);

            // Al jugador nuevo: su casa, la lista de todos y si es de noche
            socket.emit('bienvenida', {
                miId: socket.id,
                miCasa: jugador.casa,
                jugadores: estado.listarJugadores(),
                esDeNoche: rolesYNoche.obtenerEsDeNoche(),
            });

            // Si la partida ya ha empezado, el que llega tarde es aldeano
            if (rolesYNoche.hayRolesRepartidos()) {
                enviarRol(socket.id);
            }

            // A los demás: el jugador nuevo
            socket.broadcast.emit('jugadorNuevo', jugador);
        });

        socket.on('player:move', (datos) => {
            // Sin player:join no se puede mover
            if (jugador === null) {
                return;
            }

            const jugadorActualizado = estado.actualizarJugador(socket.id, datos);
            socket.broadcast.emit('jugadorMovido', jugadorActualizado);
        });

        socket.on('noche:cambiar', () => {
            if (jugador === null) {
                return;
            }

            // La primera noche se reparten los roles entre los que están conectados
            if (!rolesYNoche.hayRolesRepartidos()) {
                const ids = [];
                for (const conectado of estado.listarJugadores()) {
                    ids.push(conectado.id);
                }
                rolesYNoche.repartirRoles(ids);
                for (const id of ids) {
                    enviarRol(id);
                }
                console.log('Roles repartidos');
            }

            // A todos: si ahora es de día o de noche
            const esDeNoche = rolesYNoche.cambiarMomento();
            io.emit('momento', { esDeNoche: esDeNoche });
            let momento = 'día';
            if (esDeNoche) {
                momento = 'noche';
            }
            console.log('noche:cambiar: ahora es de ' + momento);
        });

        socket.on('disconnect', () => {
            // Si no llegó a entrar, no hay nada que quitar
            if (jugador === null) {
                return;
            }

            estado.quitarJugador(socket.id);
            rolesYNoche.quitarJugador(socket.id);
            io.emit('jugadorSale', socket.id);
            console.log('disconnect: sale ' + jugador.nom);

            // Si no queda nadie, la partida vuelve a empezar
            if (estado.contarJugadores() === 0) {
                rolesYNoche.reiniciar();
            }
        });
    });
}

module.exports = { registrarPueblo };