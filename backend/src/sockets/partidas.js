
const partidas = []
const SKINS_DISPONIBLES = require('../state/skins')

function listaPublica() {
    return partidas
        .filter(p => p.tipo === "publica" && !p.empezada)
        .map(p => ({
            id: p.id,
            titulo: p.titulo,
            tipo: p.tipo,
            max: p.max,
            jugadores: p.jugadores.map(jugador => jugador.nom)
        }))
}

function quitar(socket, io) {
    const partida = partidas.find(p => p.id === socket.data.partidaId)

    if (!partida) return

    partida.jugadores = partida.jugadores.filter(
        jugador => jugador.id !== socket.id
    )

    socket.leave(String(partida.id))
    socket.data.partidaId = null
    socket.data.partidaMax = null
    socket.data.partidaEmpezada = false
    socket.data.skin = null

    if (partida.jugadores.length === 0) {
        partidas.splice(partidas.indexOf(partida), 1)
    } else {
        if (partida.admin === socket.id) {
            partida.admin = partida.jugadores[0].id
        }

        io.to(String(partida.id)).emit("sala:actualizada", partida)
    }

    io.emit("partidas:lista", listaPublica())
}

function registrarPartidas(socket, io) {
    socket.emit("partidas:lista", listaPublica())

    socket.on("partidas:solicitarLista", () => {
        socket.emit("partidas:lista", listaPublica())
    })

    socket.on("partidas:crear", (datos, nom, cb) => {
        quitar(socket, io)

        const partida = {
            id: Date.now(),
            titulo: String(datos.titulo).slice(0, 30),
            max: Math.min(8, Math.max(6, Number(datos.max) || 6)),
            tipo: datos.tipo,
            codigo: datos.codigo,
            admin: socket.id,
            empezada: false,
            skinsDisponibles: [...SKINS_DISPONIBLES],
            jugadores: [{ id: socket.id, nom, skin: null, listo: false }]
        }

        partidas.push(partida)

        socket.data.partidaId = partida.id
        socket.data.partidaMax = partida.max
        socket.data.partidaEmpezada = false
        socket.data.nom = nom
        socket.join(String(partida.id))

        io.emit("partidas:lista", listaPublica())

        cb(partida)
    })

    socket.on("partidas:unirse", ({ id, codigo }, nom, cb) => {
        const partida = partidas.find(p =>
            id ? p.id === Number(id) : p.codigo === codigo
        )

        if (!partida) return cb({ error: "La partida no existe" })
        if (partida.empezada) return cb({ error: "La partida ya ha comenzado" })
        if (partida.jugadores.length >= partida.max) return cb({ error: "La partida está llena" })

        if (socket.data.partidaId === partida.id) {
            return cb({ sala: partida })
        }

        quitar(socket, io)

        partida.jugadores.push({ id: socket.id, nom, skin: null, listo: false })

        socket.data.partidaId = partida.id
        socket.data.partidaMax = partida.max
        socket.data.partidaEmpezada = false
        socket.data.nom = nom
        socket.join(String(partida.id))

        io.to(String(partida.id)).emit("sala:actualizada", partida)
        io.emit("partidas:lista", listaPublica())

        cb({ sala: partida })
    })

    socket.on("partidas:elegirSkin", (skin, cb) => {
        const partida = partidas.find(p => p.id === socket.data.partidaId)
        const responder = respuesta => {
            if (typeof cb === "function") cb(respuesta)
        }

        if (!partida) return responder({ error: "No estás en una sala" })
        if (partida.empezada) return responder({ error: "La partida ya ha comenzado" })
        if (!SKINS_DISPONIBLES.includes(skin)) {
            return responder({ error: "La skin seleccionada no existe" })
        }

        const jugador = partida.jugadores.find(j => j.id === socket.id)
        if (!jugador) return responder({ error: "No formas parte de esta sala" })

        const ocupada = partida.jugadores.some(
            otro => otro.id !== socket.id && otro.skin === skin
        )
        if (ocupada) return responder({ error: "La skin ya está elegida por otro jugador" })

        if (jugador.skin !== skin) jugador.listo = false
        jugador.skin = skin
        socket.data.skin = skin
        io.to(String(partida.id)).emit("sala:actualizada", partida)
        responder({ sala: partida })
    })

    socket.on("partidas:estadoListo", (listo) => {
        if (typeof listo !== "boolean") return

        const partida = partidas.find(p => p.id === socket.data.partidaId)
        if (!partida || partida.empezada) return

        const jugador = partida.jugadores.find(j => j.id === socket.id)
        if (!jugador) return
        if (listo && !jugador.skin) return

        jugador.listo = listo
        io.to(String(partida.id)).emit("sala:actualizada", partida)
    })

    socket.on("partidas:comenzar", () => {
        const partida = partidas.find(p => p.admin === socket.id)

        if (
            !partida ||
            partida.empezada ||
            partida.jugadores.length === 0 ||
            !partida.jugadores.every(jugador => jugador.skin && jugador.listo)
        ) return

        partida.empezada = true
        for (const jugador of partida.jugadores) {
            const miembro = io.sockets.sockets.get(jugador.id)
            if (miembro) miembro.data.partidaEmpezada = true
        }

        io.emit("partidas:lista", listaPublica())
        io.to(String(partida.id)).emit("sala:comenzada", partida.id)
    })

    socket.on("partidas:abandonar", () => quitar(socket, io))

    socket.on("disconnect", () => quitar(socket, io))
}

module.exports = { registrarPartidas }