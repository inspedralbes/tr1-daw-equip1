const express = require("express")
const http = require("http")
const { Server } = require("socket.io")

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
    cors: { origin: "*" }
})

const { registrarPartidas } = require("./partidas")
const { registrarPueblo } = require("./pueblo")

// Lobby: crear, listar y unirse a partidas
io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id)

    registrarPartidas(socket, io)
})

// Pueblo: el juego de Phaser (casas, posiciones de los jugadores...)
registrarPueblo(io)

const port = Number(process.env.PORT || 3000)

server.listen(port, () => {
    console.log("Servidor escuchando en el puerto " + port)
})