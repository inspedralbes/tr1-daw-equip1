const test = require('node:test')
const assert = require('node:assert/strict')
const estado = require('../state/jugadores')
const { registrarVotacion, reiniciarVotaciones } = require('../sockets/votacion')

class FakeSocket {
  constructor(id, partidaId) {
    this.id = id
    this.data = { partidaId }
    this.handlers = new Map()
    this.events = []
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

  fases() {
    return this.events.filter((e) => e.event === 'votacion:fase').map((e) => e.args[0])
  }
}

class FakeIO {
  constructor() {
    this.events = []
    this.alConectar = null
  }

  on(event, handler) {
    if (event === 'connection') this.alConectar = handler
  }

  to(room) {
    return {
      emit: (event, ...args) => this.events.push({ room, event, args }),
    }
  }

  fases() {
    return this.events.filter((e) => e.event === 'votacion:fase').map((e) => e.args[0])
  }
}

let contador = 0

// Avanza el reloj de segundo en segundo: así también saltan los temporizadores
// que se programan dentro de otro (cada fase programa la siguiente)
function avanzar(t, ms) {
  let quedan = ms
  while (quedan > 0) {
    const paso = Math.min(1000, quedan)
    t.mock.timers.tick(paso)
    quedan -= paso
  }
}

// Crea una partida con n jugadores ya dentro del pueblo
function prepararPartida(n) {
  const partidaId = `votacion-${++contador}`
  const io = new FakeIO()
  registrarVotacion(io)
  const sockets = []
  for (let i = 0; i < n; i++) {
    const socket = entrar(io, partidaId, `${partidaId}-j${i}`, `personaje${i + 1}`)
    sockets.push(socket)
  }
  return { io, partidaId, sockets }
}

function entrar(io, partidaId, id, personaje) {
  const socket = new FakeSocket(id, partidaId)
  io.alConectar(socket)
  // pueblo.js se registra antes que votacion.js: el jugador ya está en la lista
  estado.agregarJugador(id, id, personaje, partidaId)
  socket.trigger('player:join')
  return socket
}

test.beforeEach((t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
})

test.afterEach(() => {
  reiniciarVotaciones()
})

test('a los 60 s del primer día todos los vivos van a la plaza, lobos incluidos', (t) => {
  const { io, sockets } = prepararPartida(6)

  avanzar(t, 59_999)
  assert.deepEqual(io.fases().map((f) => f.fase), ['dia', 'aviso'])

  avanzar(t, 1)
  const debate = io.fases().at(-1)
  assert.equal(debate.fase, 'debate')
  assert.deepEqual(debate.orden, sockets.map((s) => s.id))
})

test('los muertos no tienen sitio en la plaza', (t) => {
  const { io, partidaId, sockets } = prepararPartida(4)
  estado.listarJugadores(partidaId).find((j) => j.id === sockets[1].id).muerto = true

  avanzar(t, 60_000)
  const debate = io.fases().at(-1)
  assert.deepEqual(debate.orden, [sockets[0].id, sockets[2].id, sockets[3].id])
})

test('la fase de votar repite el orden de la plaza', (t) => {
  const { io } = prepararPartida(3)

  avanzar(t, 60_000 + 35_000)
  const [debate, votando] = io.fases().slice(-2)
  assert.equal(votando.fase, 'votando')
  assert.deepEqual(votando.orden, debate.orden)
})

test('quien entra a mitad del debate recibe la fase actual para ir a la plaza', (t) => {
  const { io, partidaId } = prepararPartida(3)
  avanzar(t, 70_000) // 10 s dentro del debate

  const tarde = entrar(io, partidaId, `${partidaId}-tarde`, 'personaje8')
  const [fase] = tarde.fases()
  assert.equal(fase.fase, 'debate')
  assert.equal(fase.segundos, 25)
  assert.ok(Array.isArray(fase.orden))
})

test('quien entra de día, fuera de la votación, no recibe ninguna fase', (t) => {
  const { io, partidaId } = prepararPartida(3)
  avanzar(t, 10_000)

  const tarde = entrar(io, partidaId, `${partidaId}-tarde`, 'personaje8')
  assert.deepEqual(tarde.fases(), [])
})

test('después del resultado llega la noche y luego otro día con otra votación', (t) => {
  const { io } = prepararPartida(3)

  avanzar(t, 120_000)
  assert.equal(io.fases().at(-1).fase, 'noche')

  avanzar(t, 30_000)
  assert.equal(io.fases().at(-1).fase, 'dia')

  // Los demás días: 115 s de espera + 5 s de aviso
  avanzar(t, 120_000)
  assert.equal(io.fases().at(-1).fase, 'debate')
})
