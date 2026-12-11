const express = require("express")
const http = require("http")
const { Server } = require("socket.io")
const { loginTester, validarToken } = require("./auth")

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
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"]
    }
})

const { registrarPartidas, marcarPartidaTerminada } = require("./sockets/partidas")
const { registrarPueblo } = require("./sockets/pueblo")
const { registrarVotacion } = require("./sockets/votacion")
const port = process.env.PORT || 3000

// Modo del jugador: se decide UNA vez, al conectar, con el token que envía el cliente.
// Con un token de tester válido -> "tester"; sin token o con uno inválido -> "normal".
io.use((socket, next) => {
    const usuarioTester = validarToken(socket.handshake.auth?.token)
    socket.data.modo = usuarioTester ? "tester" : "normal"
    socket.data.usuarioTester = usuarioTester
    next()
})

// Lobby: login de tester, y crear, listar y unirse a partidas
io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id, socket.data.modo)

    // Cada jugador solo recibe la lista de partidas de su modo
    socket.join(`lobby:${socket.data.modo}`)

    // Login de tester: { usuario, contrasena } -> { token } o { error }
    socket.on("auth:tester", (datos, cb) => {
        if (typeof cb !== "function") return
        const token = loginTester(datos?.usuario, datos?.contrasena)
        cb(token ? { token } : { error: "Usuari o contrasenya incorrectes" })
    })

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
  // Sin servidores TURN la voz y la cámara solo funcionan si los jugadores pueden conectarse directamente
  if (process.env.NODE_ENV === "production" && !/turns?:/i.test(process.env.TURN_ICE_SERVERS || "")) {
    console.warn("AVISO: TURN_ICE_SERVERS no tiene ninguna URL turn:. La voz y la cámara pueden fallar entre redes distintas.")
  }
});
