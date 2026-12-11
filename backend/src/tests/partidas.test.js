const test = require('node:test')
const assert = require('node:assert/strict')
const { registrarPartidas, marcarPartidaTerminada } = require('../sockets/partidas')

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

// Última lista de partidas enviada al lobby de un modo ("normal" o "tester")
function ultimaLista(io, modo = 'normal') {
  return io.events
    .filter((event) => event.event === 'partidas:lista' && event.room === `lobby:${modo}`)
    .at(-1)?.args[0]
}

function conectar(io, id) {
  const socket = new FakeSocket(id, io)
  registrarPartidas(socket, io)
  return socket
}

function crear(
  socket,
  datos = { titulo: 'Sala de prueba', max: 6, tipo: 'publica' },
  nom = 'Jugador',
) {
  let respuesta
  socket.trigger('partidas:crear', datos, nom, (resultado) => {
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
    assert.deepEqual(ultimaLista(io), [])

    const publica = crear(socket, {
      titulo: 'x'.repeat(35),
      max: 6,
      tipo: 'publica',
    })

    assert.equal(publica.titulo.length, 30)
    assert.deepEqual(ultimaLista(io), [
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

  await t.test('oculta las partidas terminadas de la lista pública', () => {
    const io = new FakeIO()
    const anfitrionTerminada = conectar(io, 'anfitrion-terminada')
    const anfitrionActiva = conectar(io, 'anfitrion-activa')
    const terminada = crear(anfitrionTerminada, undefined, 'Jugador terminado')
    const activa = crear(anfitrionActiva, undefined, 'Jugador activo')

    marcarPartidaTerminada(io, terminada.id)

    assert.deepEqual(ultimaLista(io), [{
      id: activa.id,
      titulo: activa.titulo,
      tipo: 'publica',
      max: activa.max,
      empezada: false,
      jugadores: ['Jugador activo'],
    }])

    anfitrionTerminada.trigger('partidas:solicitarLista')
    assert.deepEqual(anfitrionTerminada.events.at(-1), {
      event: 'partidas:lista',
      args: [[{
        id: activa.id,
        titulo: activa.titulo,
        tipo: 'publica',
        max: activa.max,
        empezada: false,
        jugadores: ['Jugador activo'],
      }]],
    })

    anfitrionTerminada.trigger('disconnect')
    anfitrionActiva.trigger('disconnect')
  })

  await t.test('valida nombres y rechaza duplicados dentro de la misma partida', () => {
    const io = new FakeIO()
    const invalido = conectar(io, 'nombre-invalido')
    const anfitrion = conectar(io, 'anfitrion-nombres')
    const repetido = conectar(io, 'nombre-repetido')
    const sala = crear(anfitrion, undefined, 'Laia Garcia')

    assert.deepEqual(
      emitirRespuesta(
        invalido,
        'partidas:crear',
        { titulo: 'Inválida', max: 6, tipo: 'publica' },
        '  ',
      ),
      { error: 'El nombre debe tener entre 2 y 15 caracteres' },
    )
    assert.equal(invalido.data.partidaId, undefined)

    assert.deepEqual(
      emitirRespuesta(repetido, 'partidas:unirse', { id: sala.id }, 'x'),
      { error: 'El nombre debe tener entre 2 y 15 caracteres' },
    )
    assert.deepEqual(
      emitirRespuesta(
        repetido,
        'partidas:unirse',
        { id: sala.id },
        ' laia   gARCia ',
      ),
      { error: 'Ese nombre ya está en uso en esta partida. Elige otro.' },
    )
    assert.deepEqual(sala.jugadores.map((jugador) => jugador.nom), ['Laia Garcia'])
    assert.equal(repetido.data.partidaId, undefined)

    anfitrion.trigger('disconnect')
    invalido.trigger('disconnect')
    repetido.trigger('disconnect')
  })

  await t.test('permite usar el mismo nombre en partidas distintas', () => {
    const io = new FakeIO()
    const anfitrionUno = conectar(io, 'anfitrion-uno')
    const anfitrionDos = conectar(io, 'anfitrion-dos')
    const visitanteUno = conectar(io, 'visitante-uno')
    const visitanteDos = conectar(io, 'visitante-dos')
    const salaUno = crear(anfitrionUno, {
      titulo: 'Sala uno',
      max: 6,
      tipo: 'privada',
      codigo: 'codigo-uno',
    }, 'Anfitrión uno')
    const salaDos = crear(anfitrionDos, {
      titulo: 'Sala dos',
      max: 6,
      tipo: 'privada',
      codigo: 'codigo-dos',
    }, 'Anfitrión dos')

    assert.ok(emitirRespuesta(
      visitanteUno,
      'partidas:unirse',
      { codigo: salaUno.codigo },
      'Aina',
    ).sala)
    assert.ok(emitirRespuesta(
      visitanteDos,
      'partidas:unirse',
      { codigo: salaDos.codigo },
      'Aina',
    ).sala)
    assert.equal(salaUno.jugadores[1].nom, 'Aina')
    assert.equal(salaDos.jugadores[1].nom, 'Aina')

    visitanteUno.trigger('disconnect')
    visitanteDos.trigger('disconnect')
    anfitrionUno.trigger('disconnect')
    anfitrionDos.trigger('disconnect')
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

  await t.test('asigna IDs distintos a salas creadas en el mismo milisegundo', () => {
    const io = new FakeIO()
    const anfitrionUno = conectar(io, 'anfitrion-id-uno')
    const anfitrionDos = conectar(io, 'anfitrion-id-dos')
    const visitante = conectar(io, 'visitante-id')
    const ahora = Date.now
    let salaUno
    let salaDos

    try {
      Date.now = () => 123456789
      salaUno = crear(anfitrionUno, {
        titulo: 'Sala privada uno',
        max: 6,
        tipo: 'privada',
        codigo: 'codigo-uno',
      })
      salaDos = crear(anfitrionDos, {
        titulo: 'Sala privada dos',
        max: 6,
        tipo: 'privada',
        codigo: 'codigo-dos',
      })

      assert.notEqual(salaUno.id, salaDos.id)
      assert.deepEqual(
        emitirRespuesta(
          visitante,
          'partidas:unirse',
          { id: salaDos.id, codigo: 'codigo-dos' },
          'Visitante',
        ),
        { sala: salaDos },
      )
    } finally {
      Date.now = ahora
      visitante.trigger('disconnect')
      anfitrionUno.trigger('disconnect')
      anfitrionDos.trigger('disconnect')
    }
  })

  await t.test('conserva la sala durante una desconexión recuperada', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })

    const io = new FakeIO()
    const anfitrion = conectar(io, 'anfitrion-recuperado')
    const sala = crear(anfitrion)
    anfitrion.trigger('disconnect', 'transport close')

    const recuperado = new FakeSocket(anfitrion.id, io)
    recuperado.data = { ...anfitrion.data }
    recuperado.recovered = true
    registrarPartidas(recuperado, io)

    t.mock.timers.tick(120_001)
    recuperado.trigger('partidas:solicitarLista')

    const salas = recuperado.events.at(-1).args[0]
    assert.equal(salas.length, 1)
    assert.equal(salas[0].id, sala.id)
    assert.deepEqual(salas[0].jugadores, ['Jugador'])
    recuperado.trigger('disconnect', 'client namespace disconnect')
  })

  await t.test('elimina la sala cuando expira el plazo de recuperación', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })

    const io = new FakeIO()
    const anfitrion = conectar(io, 'anfitrion-expirado')
    crear(anfitrion)
    anfitrion.trigger('disconnect', 'transport close')
    t.mock.timers.tick(120_001)

    const observador = conectar(io, 'observador-expirado')
    assert.deepEqual(observador.events[0].args[0], [])
    observador.trigger('disconnect', 'client namespace disconnect')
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
    const listaEnJuego = ultimaLista(io)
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

test('separación entre testers y jugadores normales', async (t) => {
  await t.test('cada lobby solo ve las partidas de su modo', () => {
    const io = new FakeIO()
    const tester = new FakeSocket('tester-lista', io)
    tester.data.modo = 'tester'
    registrarPartidas(tester, io)
    const normal = conectar(io, 'normal-lista')

    const salaTester = crear(tester, { titulo: 'Sala tester', max: 6, tipo: 'publica' }, 'Tester')

    assert.equal(salaTester.modo, 'tester')
    assert.deepEqual(ultimaLista(io, 'normal'), [])
    assert.deepEqual(ultimaLista(io, 'tester').map((sala) => sala.id), [salaTester.id])

    normal.trigger('partidas:solicitarLista')
    assert.deepEqual(normal.events.at(-1), { event: 'partidas:lista', args: [[]] })

    tester.trigger('disconnect')
    normal.trigger('disconnect')
  })

  await t.test('un jugador normal no puede unirse a una partida de tester', () => {
    const io = new FakeIO()
    const tester = new FakeSocket('tester-unirse', io)
    tester.data.modo = 'tester'
    registrarPartidas(tester, io)
    const normal = conectar(io, 'normal-unirse')

    const publica = crear(tester, { titulo: 'Pública', max: 6, tipo: 'publica' }, 'Tester')
    assert.deepEqual(
      emitirRespuesta(normal, 'partidas:unirse', { id: publica.id }, 'Normal'),
      { error: 'La partida no existe' },
    )

    const privada = crear(tester, { titulo: 'Privada', max: 6, tipo: 'privada', codigo: '9999' }, 'Tester')
    assert.deepEqual(
      emitirRespuesta(normal, 'partidas:unirse', { codigo: privada.codigo }, 'Normal'),
      { error: 'La partida no existe' },
    )
    assert.equal(normal.data.partidaId, undefined)

    tester.trigger('disconnect')
    normal.trigger('disconnect')
  })
})
