const partidas = []
const SKINS_DISPONIBLES = require('../state/skins')
const TAMANOS_PARTIDA = [6, 8]
const MODOS = ["normal", "tester"]
const ERROR_NOMBRE_INVALIDO = 'El nom ha de tenir entre 2 i 15 caràcters'
const ERROR_NOMBRE_REPETIDO = 'Aquest nom ja està en ús en aquesta partida. Tria’n un altre.'
let ultimoIdPartida = 0

function generarIdPartida() {
    ultimoIdPartida = Math.max(Date.now(), ultimoIdPartida + 1)
    return ultimoIdPartida
}

// Cualquier socket que no sea tester cuenta como "normal"
function modoDe(socket) {
    return socket.data.modo === "tester" ? "tester" : "normal"
}

function normalizarNombre(nom) {
    if (typeof nom !== 'string') return null

    const nombre = nom.normalize('NFC').trim()
    if (nombre.length < 2 || nombre.length > 15) return null
    return nombre
}

function claveNombre(nom) {
    return nom.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('es')
}

function nombreRepetido(partida, nom, socketId) {
    const clave = claveNombre(nom)
    return partida.jugadores.some(jugador =>
        jugador.id !== socketId &&
        typeof jugador.nom === 'string' &&
        claveNombre(jugador.nom) === clave
    )
}

function repartirRoles(partida, io) {
    const lobosEnPartidaCompleta = partida.max === 6 ? 1 : 2
    const cantidadLobos = Math.min(
        partida.jugadores.length,
        Math.max(1, Math.floor(partida.jugadores.length * lobosEnPartidaCompleta / partida.max))
    )
    const roles = [
        ...Array(cantidadLobos).fill("lobo"),
        ...Array(partida.jugadores.length - cantidadLobos).fill("persona")
    ]

    for (let i = roles.length - 1; i > 0; i--) {
        const indice = Math.floor(Math.random() * (i + 1))
        const rol = roles[i]
        roles[i] = roles[indice]
        roles[indice] = rol
    }

    let numeroDeLobo = 0
    for (let indice = 0; indice < partida.jugadores.length; indice++) {
        const jugador = partida.jugadores[indice]
        const rol = roles[indice]
        const miembro = io.sockets.sockets.get(jugador.id)
        if (miembro) {
            miembro.data.rolPartida = rol === "lobo" ? "lobo" : "aldeano"
            miembro.data.numeroDeLobo = rol === "lobo" ? numeroDeLobo++ : -1
        }

        io.to(jugador.id).emit("partida:rolAsignado", {
            partidaId: partida.id,
            rol
        })
    }
}

// Solo devuelve las partidas del modo indicado ("normal" o "tester")
function listaPublica(modo) {
    return partidas
        .filter(p => p.tipo === "publica" && !p.terminada && p.modo === modo)
        .map(p => ({
            id: p.id,
            titulo: p.titulo,
            tipo: p.tipo,
            max: p.max,
            empezada: p.empezada,
            jugadores: p.jugadores.map(jugador => jugador.nom)
        }))
}

// Cada lobby recibe solo la lista de su modo
function emitirListas(io) {
    for (const modo of MODOS) {
        io.to(`lobby:${modo}`).emit("partidas:lista", listaPublica(modo))
    }
}

function marcarPartidaTerminada(io, partidaId) {
    const partida = partidas.find(p => String(p.id) === String(partidaId))
    if (!partida || partida.terminada) return

    partida.terminada = true
    emitirListas(io)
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

    emitirListas(io)
}

function registrarPartidas(socket, io) {
    socket.emit("partidas:lista", listaPublica(modoDe(socket)))

    socket.on("partidas:solicitarLista", () => {
        socket.emit("partidas:lista", listaPublica(modoDe(socket)))
    })

    socket.on("partidas:crear", (datos, nom, cb) => {
        const responder = respuesta => {
            if (typeof cb === "function") cb(respuesta)
        }
        const nombre = normalizarNombre(nom)
        if (!nombre) return responder({ error: ERROR_NOMBRE_INVALIDO })

        const max = Number(datos?.max) || 6
        if (!TAMANOS_PARTIDA.includes(max)) {
            return responder({ error: "Les partides han de ser de 6 o 8 jugadors" })
        }

        quitar(socket, io)

        const partida = {
            id: generarIdPartida(),
            titulo: String(datos.titulo).slice(0, 30),
            max,
            tipo: datos.tipo,
            codigo: datos.codigo,
            modo: modoDe(socket),
            admin: socket.id,
            empezada: false,
            terminada: false,
            skinsDisponibles: [...SKINS_DISPONIBLES],
            jugadores: [{ id: socket.id, nom: nombre, skin: null, listo: false }]
        }

        partidas.push(partida)

        socket.data.partidaId = partida.id
        socket.data.partidaMax = partida.max
        socket.data.partidaEmpezada = false
        socket.data.nom = nombre
        socket.join(String(partida.id))

        emitirListas(io)

        responder(partida)
    })

    socket.on("partidas:unirse", (datos, nom, cb) => {
        const responder = respuesta => {
            if (typeof cb === "function") cb(respuesta)
        }
        const nombre = normalizarNombre(nom)
        if (!nombre) return responder({ error: ERROR_NOMBRE_INVALIDO })

        const { id, codigo } = datos ?? {}
        // Solo se buscan partidas del mismo modo: testers y normales no se ven
        const partida = partidas.find(p =>
            p.modo === modoDe(socket) &&
            (id ? p.id === Number(id) : p.codigo === codigo)
        )

        if (!partida) return responder({ error: "La partida no existeix" })
        if (partida.tipo === "privada" && String(codigo ?? "") !== String(partida.codigo ?? "")) {
            return responder({ error: "El codi de la partida no és correcte" })
        }
        if (partida.empezada) return responder({ error: "La partida ja ha començat" })

        if (socket.data.partidaId === partida.id) {
            return responder({ sala: partida })
        }

        if (partida.jugadores.length >= partida.max) {
            return responder({ error: "La partida és plena" })
        }
        if (nombreRepetido(partida, nombre, socket.id)) {
            return responder({ error: ERROR_NOMBRE_REPETIDO })
        }

        quitar(socket, io)

        partida.jugadores.push({ id: socket.id, nom: nombre, skin: null, listo: false })

        socket.data.partidaId = partida.id
        socket.data.partidaMax = partida.max
        socket.data.partidaEmpezada = false
        socket.data.nom = nombre
        socket.join(String(partida.id))

        io.to(String(partida.id)).emit("sala:actualizada", partida)
        emitirListas(io)

        responder({ sala: partida })
    })

    socket.on("partidas:elegirSkin", (skin, cb) => {
        const partida = partidas.find(p => p.id === socket.data.partidaId)
        const responder = respuesta => {
            if (typeof cb === "function") cb(respuesta)
        }

        if (!partida) return responder({ error: "No ets a cap sala" })
        if (partida.empezada) return responder({ error: "La partida ja ha començat" })
        if (!SKINS_DISPONIBLES.includes(skin)) {
            return responder({ error: "El personatge seleccionat no existeix" })
        }

        const jugador = partida.jugadores.find(j => j.id === socket.id)
        if (!jugador) return responder({ error: "No formes part d'aquesta sala" })

        const ocupada = partida.jugadores.some(
            otro => otro.id !== socket.id && otro.skin === skin
        )
        if (ocupada) return responder({ error: "Un altre jugador ja ha triat aquest personatge" })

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

    socket.on("partidas:comenzar", (cb) => {
        const responder = respuesta => {
            if (typeof cb === "function") cb(respuesta)
        }
        const partida = partidas.find(p => p.admin === socket.id)

        if (!partida) return responder({ error: "Només l'amfitrió pot començar la partida" })
        if (partida.empezada) return responder({ error: "La partida ja ha començat" })
        if (!partida.jugadores.every(jugador => jugador.skin && jugador.listo)) {
            return responder({ error: "Tots els jugadors han de triar personatge i estar preparats" })
        }

        repartirRoles(partida, io)
        partida.empezada = true
        for (const jugador of partida.jugadores) {
            const miembro = io.sockets.sockets.get(jugador.id)
            if (miembro) miembro.data.partidaEmpezada = true
        }

        emitirListas(io)
        io.to(String(partida.id)).emit("sala:comenzada", partida.id)
        responder({ ok: true })
    })

    socket.on("partidas:abandonar", () => quitar(socket, io))

    socket.on("disconnect", () => quitar(socket, io))
}

module.exports = { registrarPartidas, marcarPartidaTerminada }
