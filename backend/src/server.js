const express = require("express")
const http = require("http")
const { Server } = require("socket.io")
const { DURACION_RECUPERACION_MS } = require("./sockets/recuperacion")

const app = express()
const server = http.createServer(app)
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",")
    : [
        "https://thevillage.daw.inspedralbes.cat",
        "http://localhost:5173",
        "http://127.0.0.1:5173"
      ]

const io = new Server(server, {
    connectionStateRecovery: {
        maxDisconnectionDuration: DURACION_RECUPERACION_MS,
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
  console.log(`Servidor escoltant a http://localhost:${port}`)
});

const { loginTester, validarToken } = require("./auth")

// Antes de io.on("connection", ...)
io.use((socket, next) => {
    const usuarioTester = validarToken(socket.handshake.auth?.token)
    socket.data.modo = usuarioTester ? "tester" : "normal"
    socket.data.usuarioTester = usuarioTester
    next()
})

io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id, socket.data.modo)
    socket.join(`lobby:${socket.data.modo}`)

    socket.on("auth:tester", (datos, cb) => {
        if (typeof cb !== "function") return
        const token = loginTester(datos?.usuario, datos?.contrasena)
        cb(token ? { token } : { error: "Usuari o contrasenya incorrectes" })
    })

    registrarPartidas(socket, io)
})