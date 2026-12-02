
const express = require("express")
const http = require("http")
const { Server } = require("socket.io")

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
    cors: { origin: "*" }
})

const { registrarPartidas } = require("./partidas")

io.on("connection", (socket) => {
    console.log("Jugador conectado:", socket.id)

    registrarPartidas(socket, io)
})

server.listen(3000, () => {
    console.log("Servidor escuchando en el puerto 3000")
})