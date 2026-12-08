const test = require('node:test')
const assert = require('node:assert/strict')
const { registrarPartidas } = require('../sockets/partidas')

class FakeSocket {
  constructor(id, io) {
    this.id = id
    this.data = {}
    this.handlers = new Map()
    this.events = []
    this.io = io
    this.rooms = new Set()
    io.sockets.sockets.set(id, this)
  }

  on(event, handler) {
    this.handlers.set(event, handler)
  }

  emit(event, ...args) {
    this.events.push({ event, args })
  }

  trigger(event, ...args) {
    return this.handlers.get(event)?.(...args)
  }

  join(room) {
    this.rooms.add(room)
  }

  leave(room) {
    this.rooms.delete(room)
  }
}

class FakeIO {
  constructor() {
    this.sockets = { sockets: new Map() }
    this.events = []
  }

  emit(event, ...args) {
    this.events.push({ event, args })
  }

  to(room) {
    return {
      emit: (event, ...args) => this.events.push({ room, event, args }),
    }
  }
}

function conectar(io, id) {
  const socket = new FakeSocket(id, io)
  registrarPartidas(socket, io)
  return socket
}

function crear(socket, datos = { titulo: 'Sala de prueba', max: 6, tipo: 'publica' }) {
  let respuesta
  socket.trigger('partidas:crear', datos, 'Jugador', (resultado) => {
    respuesta = resultado
  })
  return respuesta
}

function emitirRespuesta(socket, evento, ...args) {
  let respuesta
  socket.trigger(evento, ...args, (resultado) => {
    respuesta = resultado
  })
  return respuesta
}

test('eventos de partidas', async (t) => {
  await t.test('envía la lista al conectar y al solicitarla', () => {
    const io = new FakeIO()
    const socket = conectar(io, 'lista')

    assert.deepEqual(socket.events[0], {
      event: 'partidas:lista',
      args: [[]],
    })

    socket.trigger('partidas:solicitarLista')
    assert.deepEqual(socket.events[1], {
      event: 'partidas:lista',
      args: [[]],
    })
  })

  await t.test('rechaza tamaños no admitidos sin crear una sala', () => {
    const io = new FakeIO()
    const socket = conectar(io, 'tamano')

    assert.deepEqual(crear(socket, { titulo: 'Inválida', max: 5, tipo: 'publica' }), {
      error: 'Las partidas deben ser de 6 u 8 jugadores',
    })
    assert.equal(socket.data.partidaId, undefined)
    assert.deepEqual(io.events, [])
  })

  await t.test('crea salas y solo publica las salas públicas', () => {
    const io = new FakeIO()
    const socket = conectar(io, 'anfitrion')
    const privada = crear(socket, { titulo: 'Privada', max: 8, tipo: 'privada', codigo: '1234' })

    assert.equal(privada.max, 8)
    assert.deepEqual(io.events.at(-1).args[0], [])

    const publica = crear(socket, {
      titulo: 'x'.repeat(35),
      max: 6,
      tipo: 'publica',
    })

    assert.equal(publica.titulo.length, 30)
    assert.deepEqual(io.events.at(-1).args[0], [
      {
        id: publica.id,
        titulo: publica.titulo,
        tipo: 'publica',
        max: 6,
        empezada: false,
        jugadores: ['Jugador'],
      },
    ])
    socket.trigger('disconnect')
  })

  await t.test('solo permite entrar en una sala privada con el código correcto', () => {
    const io = new FakeIO()
    const anfitrion = conectar(io, 'anfitrion-privada')
    const visitante = conectar(io, 'visitante-privada')
    const sala = crear(anfitrion, {
      titulo: 'Privada',
      max: 6,
      tipo: 'privada',
      codigo: '1234',
    })

    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:unirse', { id: sala.id }, 'Visitante'),
      { error: 'El código de la partida no es correcto' },
    )
    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:unirse', { id: sala.id, codigo: '9999' }, 'Visitante'),
      { error: 'El código de la partida no es correcto' },
    )
    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:unirse', { id: sala.id, codigo: '1234' }, 'Visitante'),
      { sala },
    )

    visitante.trigger('disconnect')
    anfitrion.trigger('disconnect')
  })

  await t.test('rechaza unirse a una sala inexistente y a una skin ya ocupada', () => {
    const io = new FakeIO()
    const anfitrion = conectar(io, 'anfitrion-skin')
    const visitante = conectar(io, 'visitante-skin')
    const sala = crear(anfitrion)

    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:unirse', { id: -1 }, 'Visitante'),
      { error: 'La partida no existe' },
    )
    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:elegirSkin', 'personaje1'),
      { error: 'No estás en una sala' },
    )

    emitirRespuesta(visitante, 'partidas:unirse', { id: sala.id }, 'Visitante')
    assert.equal(emitirRespuesta(anfitrion, 'partidas:elegirSkin', 'personaje1').sala.jugadores[0].skin, 'personaje1')
    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:elegirSkin', 'personaje1'),
      { error: 'La skin ya está elegida por otro jugador' },
    )
    assert.equal(
      emitirRespuesta(visitante, 'partidas:elegirSkin', 'personaje2').sala.jugadores[1].skin,
      'personaje2',
    )

    visitante.trigger('disconnect')
    anfitrion.trigger('disconnect')
  })

  await t.test('solo permite comenzar cuando el anfitrión tiene a todos listos', () => {
    const io = new FakeIO()
    const anfitrion = conectar(io, 'anfitrion-start')
    const visitante = conectar(io, 'visitante-start')
    const espectador = conectar(io, 'espectador-start')
    const sala = crear(anfitrion)
    emitirRespuesta(visitante, 'partidas:unirse', { id: sala.id }, 'Visitante')

    anfitrion.trigger('partidas:estadoListo', true)
    assert.deepEqual(
      emitirRespuesta(anfitrion, 'partidas:comenzar'),
      { error: 'Todos los jugadores deben elegir personaje y estar listos' },
    )

    emitirRespuesta(anfitrion, 'partidas:elegirSkin', 'personaje1')
    emitirRespuesta(visitante, 'partidas:elegirSkin', 'personaje2')
    anfitrion.trigger('partidas:estadoListo', true)
    visitante.trigger('partidas:estadoListo', true)

    assert.deepEqual(
      emitirRespuesta(visitante, 'partidas:comenzar'),
      { error: 'Solo el anfitrión puede comenzar la partida' },
    )
    assert.deepEqual(emitirRespuesta(anfitrion, 'partidas:comenzar'), { ok: true })
    assert.equal(anfitrion.data.partidaEmpezada, true)
    assert.equal(visitante.data.partidaEmpezada, true)
    const listaEnJuego = io.events
      .filter((event) => event.event === 'partidas:lista')
      .at(-1).args[0]
    assert.deepEqual(listaEnJuego, [
      {
        id: sala.id,
        titulo: sala.titulo,
        tipo: 'publica',
        max: sala.max,
        empezada: true,
        jugadores: ['Jugador', 'Visitante'],
      },
    ])
    assert.deepEqual(
      emitirRespuesta(
        espectador,
        'partidas:unirse',
        { id: sala.id },
        'Espectador',
      ),
      { error: 'La partida ya ha comenzado' },
    )
    const asignaciones = io.events.filter(
      (event) => event.event === 'partida:rolAsignado',
    )
    assert.deepEqual(
      asignaciones.map((event) => event.room).sort(),
      [anfitrion.id, visitante.id].sort(),
    )
    assert.ok(
      asignaciones.every((event) => ['persona', 'lobo'].includes(event.args[0].rol)),
    )
    assert.ok(
      io.events.some((event) => event.event === 'sala:comenzada'),
    )

    espectador.trigger('disconnect')
    visitante.trigger('disconnect')
    anfitrion.trigger('disconnect')
  })
})
