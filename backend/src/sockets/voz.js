
const estado = require('../state/jugadores');
const { obtenerEstadoNoche } = require('./pueblo');

function registrarVoz(io) {

    io.on('connection', (socket) => {

        // Comprobar si el jugador puede utilizar la voz
        function puedeHablar(destino) {
            const partidaId = socket.data.partidaId;

            if (!partidaId || !socket.data.partidaEmpezada) return false;

            const noche = obtenerEstadoNoche(String(partidaId));

            if (noche.obtenerEsDeNoche()) return false;

            const jugadores = estado.listarJugadores(String(partidaId));

            const emisorExiste = jugadores.some(j => j.id === socket.id);
            const receptorExiste = jugadores.some(j => j.id === destino);

            if (!emisorExiste || !receptorExiste) return false;

            const receptor = io.sockets.sockets.get(destino);

            return receptor &&
                receptor.rooms.has(String(partidaId));
        }

        // Reenviar señalización WebRTC
        function reenviar(evento, datos, campo) {

            const { destino, [campo]: contenido } = datos || {};

            if (typeof destino !== 'string' || !contenido) return;
            if (!puedeHablar(destino)) return;

            io.to(destino).emit(evento, {
                desde: socket.id,
                [campo]: contenido
            });
        }

        socket.on('voz:oferta', datos => {
            reenviar('voz:oferta', datos, 'oferta');
        });

        socket.on('voz:respuesta', datos => {
            reenviar('voz:respuesta', datos, 'respuesta');
        });

        socket.on('voz:ice', datos => {
            reenviar('voz:ice', datos, 'candidato');
        });

    });
}

module.exports = { registrarVoz };