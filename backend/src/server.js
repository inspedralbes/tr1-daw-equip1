const express = require("express")
const http = require("http")
const { Server } = require("socket.io")
const { DURACION_RECUPERACION_MS } = require("./sockets/recuperacion")

const app = express()
const server = http.createServer(app)
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : process.env.NODE_ENV === "production"
        ? []
        : true

if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
    throw new Error("CORS_ORIGIN must be configured in production")
}

const io = new Server(server, {
    connectionStateRecovery: {
        maxDisconnectionDurationº: DURACION_RECUPERACION_MS,
        skipMiddlewares: false
    },
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"]
    }
})

const { registrarPartidas, marcarPartidaTerminada } = require("./sockets/partidas")
const { registrarPueblo } = require("./sockets/pueblo")
const { registrarVotacion } = require("./sockets/votacion")
const port = process.env.PORT || 3000

// Lobby: crear, listar y unirse a partidas
io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id)

    registrarPartidas(socket, io)
})

// Pueblo: el juego de Phaser (casas, posiciones de los jugadores...)
// Se registra primero para que player:join añada al jugador antes de sincronizar la fase.
let actualizarVotacion = () => false
registrarPueblo(
    io,
    (...args) => actualizarVotacion(...args),
    (partidaId) => marcarPartidaTerminada(io, partidaId)
)

// Votación sincronizada con el reloj principal del pueblo.
actualizarVotacion = registrarVotacion(io)

server.listen(port, () => {
  console.log(`Servidor escoltant al port ${port}`)
});