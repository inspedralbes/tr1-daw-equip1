const { createServer } = require("node:http");
const express = require("express");
const { Server } = require("socket.io");
const { registrarPueblo } = require("./pueblo");
const estado = require("./jugadores");

const app = express();
const httpServer = createServer(app);
// cors: el frontend (puerto 5173) se conecta desde otro origen que el backend (puerto 3000)
const io = new Server(httpServer, { cors: { origin: "*" } });
const port = Number(process.env.PORT ?? 3000);

// { id, titulo, max, tipo, codigo, admin, comenzada, jugadores: [{ id, nom }] }
const partidas = [];

const listaPublica = () =>
  partidas
    .filter((p) => p.tipo === "publica" && !p.comenzada)
    .map((p) => ({ id: p.id, titulo: p.titulo, max: p.max, tipo: p.tipo, jugadores: p.jugadores.length }));

// Saca al jugador de su sala. Si era el admin, el siguiente pasa a serlo.
function quitar(socket) {
  for (const sala of [...partidas]) {
    if (!sala.jugadores.some((j) => j.id === socket.id)) continue;
    sala.jugadores = sala.jugadores.filter((j) => j.id !== socket.id);
    socket.leave(sala.id);
    if (sala.jugadores.length === 0) {
      partidas.splice(partidas.indexOf(sala), 1);
    } else {
      if (sala.admin === socket.id) sala.admin = sala.jugadores[0].id;
      io.to(sala.id).emit("sala:actualizada", sala);
    }
  }
  io.emit("partidas:lista", listaPublica());
}

app.get("/", (_request, response) => {
  response.send("Servidor en funcionament");
});

// Ver los jugadores conectados: http://localhost:3000/api/jugadores
app.get("/api/jugadores", (_request, response) => {
  response.json({
    total: estado.contarJugadores(),
    jugadores: estado.listarJugadores(),
  });
});

io.on("connection", (socket) => {
  console.log("Client connectat: " + socket.id);
  socket.emit("welcome", "Connexió establerta amb el servidor");
  socket.emit("partidas:lista", listaPublica());

  socket.on("partidas:crear", (datos, nom, cb) => {
    const sala = {
      id: Math.random().toString(36).slice(2, 8),
      titulo: String(datos.titulo).slice(0, 30),
      max: Math.min(8, Math.max(6, Number(datos.max) || 6)),
      tipo: datos.tipo,
      codigo: datos.codigo,
      admin: socket.id,
      jugadores: [{ id: socket.id, nom }],
    };
    partidas.push(sala);
    socket.join(sala.id);
    io.emit("partidas:lista", listaPublica());
    cb(sala);
  });

  socket.on("partidas:unirse", ({ id, codigo }, nom, cb) => {
    const sala = id
      ? partidas.find((p) => p.id === id)
      : partidas.find((p) => p.codigo === codigo);
    if (!sala) return cb({ error: "La partida no existe" });
    if (sala.comenzada) return cb({ error: "La partida ya ha comenzado" });
    if (sala.jugadores.length >= sala.max) return cb({ error: "La partida está llena" });

    if (!sala.jugadores.some((j) => j.id === socket.id)) {
      sala.jugadores.push({ id: socket.id, nom });
      socket.join(sala.id);
    }
    io.to(sala.id).emit("sala:actualizada", sala);
    io.emit("partidas:lista", listaPublica());
    cb({ sala });
  });

  // Solo el admin puede comenzar
  socket.on("partidas:comenzar", () => {
    const sala = partidas.find((p) => p.admin === socket.id);
    if (!sala) return;
    sala.comenzada = true;
    io.emit("partidas:lista", listaPublica());
    io.to(sala.id).emit("sala:comenzada", sala.id);
  });

  socket.on("partidas:abandonar", () => quitar(socket));

  // Al conectarse, recibe las partidas que ya existen
  socket.emit("partidas:lista", partidas);

  // Alguien crea una partida: se guarda y se avisa a todos
  socket.on("partidas:crear", (partida) => {
    partidas.push({
      id: Date.now(),
      titulo: String(partida.titulo).slice(0, 30),
      max: Number(partida.max),
      tipo: partida.tipo,
      codigo: partida.codigo,
    });
    io.emit("partidas:lista", partidas);
  });

  socket.on("disconnect", () => {
    console.log("Client desconnectat: " + socket.id);
    quitar(socket);
  });
});

registrarPueblo(io);
httpServer.listen(port, () => {
  console.log(`Servidor escoltant a http://localhost:${port}`);
});