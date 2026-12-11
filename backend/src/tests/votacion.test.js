const test = require('node:test')
const assert = require('node:assert/strict')
const { registrarPueblo } = require('../sockets/pueblo')
const { registrarVotacion } = require('../sockets/votacion')
const estado = require('../state/jugadores')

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
    const handlers = this.handlers.get(event) ?? []
    handlers.push(handler)
    this.handlers.set(event, handlers)
  }

  emit(event, ...args) {
    this.events.push({ event, args })
  }

  trigger(event, ...args) {
    for (const handler of this.handlers.get(event) ?? []) {
      handler(...args)
    }
  }

  join(room) {
    this.rooms.add(room)
  }

  leave(room) {
    this.rooms.delete(room)
  }

  to(room) {
    return this.io.to(room)
  }
}

class FakeIO {
  constructor() {
    this.sockets = { sockets: new Map() }
    this.events = []
    this.connectionHandlers = []
  }

  on(event, handler) {
    if (event === 'connection') {
      this.connectionHandlers.push(handler)
    }
  }

  to(room) {
    return {
      emit: (event, ...args) => this.events.push({ room, event, args }),
    }
  }

  connect(socket) {
    for (const handler of this.connectionHandlers) {
      handler(socket)
    }
  }
}

test('una votación que elimina al último lobo termina la partida y detiene sus fases', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  const partidasTerminadas = []
  registrarPueblo(
    io,
    (...args) => actualizarVotacion(...args),
    (partidaId) => partidasTerminadas.push(partidaId),
  )
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `votacion-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`jugador-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(50_001)
  const aviso = io.events.find(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'aviso',
  )
  assert.equal(aviso.args[0].segundos, 10)

  estado.actualizarJugador(jugadores[0].id, {
    x: 700,
    y: 450,
    dir: 'abajo',
    andando: false,
    forma: 'lobo',
    durmiendo: false,
  }, partidaId)
  t.mock.timers.tick(10_001)
  const debate = io.events.findLast(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'debate',
  )
  assert.equal(debate.args[0].segundos, 40)
  const posiciones = [
    { x: 624, y: 414 },
    { x: 586, y: 444 },
    { x: 533, y: 444 },
    { x: 495, y: 413 },
    { x: 496, y: 370 },
    { x: 534, y: 340 },
  ]
  const jugadoresEnPlaza = estado.listarJugadores(partidaId)
  assert.deepEqual(
    jugadoresEnPlaza.map(({ x, y }) => ({ x, y })),
    posiciones,
  )
  assert.ok(jugadoresEnPlaza.every(({ forma }) => forma === 'aldeano'))
  assert.equal(
    io.events.filter(({ event }) => event === 'jugadorMovido').length,
    jugadores.length,
  )

  jugadores[0].trigger('player:move', {
    x: 20,
    y: 30,
    dir: 'izquierda',
    andando: true,
    forma: 'aldeano',
    durmiendo: false,
  })
  assert.equal(estado.listarJugadores(partidaId)[0].posicionFija, true)
  assert.deepEqual(
    { x: estado.listarJugadores(partidaId)[0].x, y: estado.listarJugadores(partidaId)[0].y },
    posiciones[0],
  )

  t.mock.timers.tick(40_001)
  assert.ok(io.events.some(({ event, args }) =>
    event === 'votacion:fase' &&
    args[0].fase === 'votando' &&
    args[0].segundos === 20,
  ))
  const lobo = jugadores[0]
  for (const aldeano of jugadores.slice(1)) {
    aldeano.trigger('votacion:votar', lobo.id)
  }

  t.mock.timers.tick(20_001)

  const finales = io.events.filter(({ event }) => event === 'finDePartida')
  assert.equal(finales.length, 1)
  assert.equal(finales[0].args[0].ganador, 'aldeanos')
  assert.deepEqual(partidasTerminadas, [partidaId])
  assert.ok(io.events.some(({ event, args }) =>
    event === 'votacion:resultado' && args[0].eliminado.id === lobo.id,
  ))
  assert.ok(io.events.some(({ room, event, args }) =>
    room === partidaId &&
    event === 'chat:mensaje' &&
    args[0].tipo === 'sistema' &&
    args[0].text === 'Jugador 0 ha sido expulsado por votación',
  ))

  const fasesAntesDeAvanzar = io.events.filter(({ event }) => event === 'votacion:fase').length
  t.mock.timers.tick(60_000)
  assert.equal(
    io.events.filter(({ event }) => event === 'votacion:fase').length,
    fasesAntesDeAvanzar,
  )

  for (const jugador of jugadores) {
    jugador.trigger('player:leave')
  }
})

test('reenvía el debate al jugador que entra durante la fase y le asigna un sitio libre', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `debate-${Date.now()}`
  const jugadores = Array.from({ length: 5 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`jugador-debate-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(50_001)
  t.mock.timers.tick(10_001)

  const nuevoJugador = new FakeSocket('jugador-debate-nuevo', io)
  nuevoJugador.data = {
    partidaId,
    partidaEmpezada: true,
    partidaMax: 6,
    nom: 'Jugador nuevo',
    skin: 'personaje6',
    rolPartida: 'aldeano',
    numeroDeLobo: -1,
  }
  io.connect(nuevoJugador)
  nuevoJugador.trigger('player:join')

  const faseReenviada = nuevoJugador.events.find(({ event }) => event === 'votacion:fase')
  assert.ok(faseReenviada)
  assert.equal(faseReenviada.args[0].fase, 'debate')
  assert.ok(faseReenviada.args[0].segundos > 0)
  assert.deepEqual(faseReenviada.args[0].orden, [
    ...jugadores.map((jugador) => jugador.id),
    nuevoJugador.id,
  ])
  assert.deepEqual(
    {
      x: estado.listarJugadores(partidaId)[5].x,
      y: estado.listarJugadores(partidaId)[5].y,
    },
    { x: 534, y: 340 },
  )
  assert.ok(io.events.some(({ event, args }) =>
    event === 'votacion:fase' &&
    args[0].fase === 'debate' &&
    args[0].orden.includes(nuevoJugador.id),
  ))

  for (const jugador of [...jugadores, nuevoJugador]) {
    jugador.trigger('player:leave')
  }
})

test('elimina inmediatamente al jugador y rechaza su reentrada tras desconectarse', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `desconexion-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`jugador-recuperado-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(50_001)
  t.mock.timers.tick(10_001)
  jugadores[0].trigger('disconnect', 'transport close')

  assert.equal(estado.listarJugadores(partidaId).length, 5)
  assert.equal(estado.listarJugadores(partidaId).some(({ id }) => id === jugadores[0].id), false)
  assert.ok(io.events.some(({ event, args }) =>
    event === 'jugadorSale' && args[0] === jugadores[0].id,
  ))

  const reconectado = new FakeSocket('jugador-sin-sesion', io)
  io.connect(reconectado)
  reconectado.trigger('player:join')
  assert.ok(reconectado.events.some(({ event, args }) =>
    event === 'entradaRechazada' && args[0].motivo === 'partida-no-disponible',
  ))
  assert.equal(estado.listarJugadores(partidaId).length, 5)

  for (const socket of [...jugadores.slice(1), reconectado]) {
    socket.trigger('player:leave')
  }
})

test('cuenta el voto ya emitido aunque quien votó se desconecte', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `voto-desconexion-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`voto-jugador-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(50_001)
  t.mock.timers.tick(10_001)
  t.mock.timers.tick(40_001)

  jugadores[1].trigger('votacion:votar', jugadores[0].id)
  jugadores[1].trigger('disconnect', 'transport close')
  assert.equal(estado.listarJugadores(partidaId).length, 5)

  t.mock.timers.tick(20_001)

  assert.ok(io.events.some(({ event, args }) =>
    event === 'votacion:resultado' && args[0].eliminado?.id === jugadores[0].id,
  ))
  assert.ok(io.events.some(({ event, args }) =>
    event === 'finDePartida' && args[0].ganador === 'aldeanos',
  ))

  for (const jugador of [...jugadores.slice(0, 1), ...jugadores.slice(2)]) {
    jugador.trigger('player:leave')
  }
})

test('mantiene los mismos límites de fase en las rondas posteriores', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `ronda-siguiente-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`jugador-ronda-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(120_001)
  t.mock.timers.tick(30_001)
  t.mock.timers.tick(110_001)

  const avisos = io.events.filter(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'aviso',
  )
  assert.equal(avisos.length, 2)
  assert.equal(avisos[1].args[0].segundos, 10)

  t.mock.timers.tick(10_001)
  const debates = io.events.filter(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'debate',
  )
  assert.equal(debates.length, 2)
  assert.equal(debates[1].args[0].segundos, 40)

  t.mock.timers.tick(40_001)
  const votaciones = io.events.filter(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'votando',
  )
  assert.equal(votaciones.length, 2)
  assert.equal(votaciones[1].args[0].segundos, 20)

  for (const jugador of jugadores) {
    jugador.trigger('player:leave')
  }
})

test('el chat separa vivos y muertos y anuncia eliminaciones y salidas', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })

  const io = new FakeIO()
  registrarPueblo(io)
  registrarVotacion(io)

  const partidaId = `chat-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice < 2
    const socket = new FakeSocket(`chat-jugador-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? indice : -1,
      modo: 'tester', // prueba:morir solo funciona para testers
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  jugadores[0].trigger('chat:enviar', 'mensaje para vivos')
  const mensajeVivos = io.events.filter(({ event, args }) =>
    event === 'chat:mensaje' && args[0].text === 'mensaje para vivos',
  )
  assert.deepEqual(
    mensajeVivos.map(({ room }) => room).sort(),
    jugadores.map(({ id }) => id).sort(),
  )
  assert.ok(mensajeVivos.every(({ args }) => args[0].canal === 'vivos'))

  jugadores[2].trigger('prueba:morir')
  assert.ok(io.events.some(({ room, event, args }) =>
    room === partidaId &&
    event === 'chat:mensaje' &&
    args[0].tipo === 'sistema' &&
    args[0].text === 'Jugador 2 ha muerto',
  ))

  jugadores[2].trigger('chat:enviar', 'mensaje para muertos')
  const mensajeMuertos = io.events.filter(({ event, args }) =>
    event === 'chat:mensaje' && args[0].text === 'mensaje para muertos',
  )
  assert.deepEqual(mensajeMuertos.map(({ room }) => room), [jugadores[2].id])
  assert.equal(mensajeMuertos[0].args[0].canal, 'muertos')

  jugadores[5].trigger('player:leave')
  assert.ok(io.events.some(({ room, event, args }) =>
    room === partidaId &&
    event === 'chat:mensaje' &&
    args[0].tipo === 'sistema' &&
    args[0].text === 'Jugador 5 ha abandonado la partida',
  ))

  for (const jugador of jugadores.slice(0, 5)) {
    jugador.trigger('player:leave')
  }
})

test('un jugador normal no puede usar las teclas de tester (N, M y V)', () => {
  const io = new FakeIO()
  registrarPueblo(io)
  registrarVotacion(io)

  const partidaId = `normal-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice < 2
    const socket = new FakeSocket(`normal-jugador-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? indice : -1,
      modo: 'normal',
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  const eventosAntes = io.events.length
  jugadores[2].trigger('prueba:morir')
  jugadores[2].trigger('noche:cambiar')
  jugadores[2].trigger('prueba:votacion')

  assert.equal(io.events.length, eventosAntes)
  assert.ok(!io.events.some(({ event, args }) =>
    event === 'chat:mensaje' && args[0]?.text === 'Jugador 2 ha muerto',
  ))

  for (const jugador of jugadores) jugador.trigger('disconnect')
})

test('la tecla V salta al momento de la votación, de día y de noche', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `saltar-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice < 2
    const socket = new FakeSocket(`saltar-jugador-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? indice : -1,
      modo: 'tester',
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })
  const tester = jugadores[2]
  const avisos = () => io.events.filter(({ event, args }) =>
    event === 'votacion:fase' && args[0].fase === 'aviso',
  ).length

  // De día: el reloj salta a 71 s y en el siguiente segundo empieza el aviso
  tester.trigger('prueba:votacion')
  assert.equal(io.events.findLast(({ event }) => event === 'tiempo').args[0].segundos, 71)
  t.mock.timers.tick(1_001)
  assert.equal(avisos(), 1)

  // Si la votación ya ha empezado, pulsar V otra vez no hace nada
  tester.trigger('prueba:votacion')
  t.mock.timers.tick(1_001)
  assert.equal(avisos(), 1)

  // De noche: primero se hace de día y luego salta a la votación
  tester.trigger('noche:cambiar') // cuenta los votos y pasa a la noche
  tester.trigger('prueba:votacion')
  const tiempo = io.events.findLast(({ event }) => event === 'tiempo').args[0]
  assert.equal(tiempo.esDeNoche, false)
  assert.equal(tiempo.segundos, 71)
  t.mock.timers.tick(1_001)
  assert.equal(avisos(), 2)

  for (const jugador of jugadores) jugador.trigger('player:leave')
})

test('los votos a un jugador que se ha ido no cuentan', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })

  const io = new FakeIO()
  let actualizarVotacion = () => false
  registrarPueblo(io, (...args) => actualizarVotacion(...args))
  actualizarVotacion = registrarVotacion(io)

  const partidaId = `voto-ido-${Date.now()}`
  const jugadores = Array.from({ length: 6 }, (_, indice) => {
    const esLobo = indice === 0
    const socket = new FakeSocket(`voto-ido-${indice}`, io)
    socket.data = {
      partidaId,
      partidaEmpezada: true,
      partidaMax: 6,
      nom: `Jugador ${indice}`,
      skin: `personaje${indice + 1}`,
      rolPartida: esLobo ? 'lobo' : 'aldeano',
      numeroDeLobo: esLobo ? 0 : -1,
    }
    io.connect(socket)
    socket.trigger('player:join')
    return socket
  })

  t.mock.timers.tick(50_001)
  t.mock.timers.tick(10_001)
  t.mock.timers.tick(40_001)

  // Dos votos al jugador 5 (que luego se va) y uno al jugador 4
  jugadores[1].trigger('votacion:votar', jugadores[5].id)
  jugadores[2].trigger('votacion:votar', jugadores[5].id)
  jugadores[3].trigger('votacion:votar', jugadores[4].id)
  jugadores[5].trigger('disconnect', 'transport close')

  t.mock.timers.tick(20_001)

  assert.ok(io.events.some(({ event, args }) =>
    event === 'votacion:resultado' && args[0].eliminado?.id === jugadores[4].id,
  ))

  for (const jugador of jugadores.slice(0, 5)) {
    jugador.trigger('player:leave')
  }
})
