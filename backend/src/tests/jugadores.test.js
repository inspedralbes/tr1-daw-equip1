const test = require('node:test')
const assert = require('node:assert/strict')
const jugadores = require('../state/jugadores')

test('jugadores de una partida', async (t) => {
  const partidaId = `jugadores-${Date.now()}`

  await t.test('asigna una casa y permite consultar el jugador', () => {
    const aleatorioOriginal = Math.random
    let jugador
    try {
      Math.random = () => 0.99
      jugador = jugadores.agregarJugador(
        'socket-1',
        'Laia',
        'personaje1',
        partidaId,
        6,
      )
    } finally {
      Math.random = aleatorioOriginal
    }

    assert.equal(jugador.casa, 5)
    assert.equal(jugador.nom, 'Laia')
    assert.deepEqual(jugadores.listarJugadores(partidaId), [jugador])
    assert.equal(jugadores.contarJugadores(partidaId), 1)
  })

  await t.test('rechaza skins inexistentes y repetidas', () => {
    assert.equal(
      jugadores.agregarJugador('socket-2', 'Pol', 'inventado', partidaId, 6),
      false,
    )
    assert.equal(
      jugadores.agregarJugador('socket-2', 'Pol', 'personaje1', partidaId, 6),
      false,
    )
    assert.equal(jugadores.contarJugadores(partidaId), 1)
  })

  await t.test('libera la casa al salir y no admite más jugadores que el máximo', () => {
    for (let indice = 2; indice <= 6; indice += 1) {
      assert.notEqual(
        jugadores.agregarJugador(
          `socket-${indice}`,
          `Jugador ${indice}`,
          `personaje${indice}`,
          partidaId,
          6,
        ),
        false,
      )
    }

    assert.equal(
      new Set(jugadores.listarJugadores(partidaId).map((jugador) => jugador.casa))
        .size,
      6,
    )
    assert.equal(
      jugadores.agregarJugador('socket-7', 'Extra', 'personaje7', partidaId, 6),
      null,
    )
    const jugadorCasaLiberada = jugadores
      .listarJugadores(partidaId)
      .find((jugador) => jugador.id === 'socket-1').casa
    assert.equal(jugadores.quitarJugador('socket-1', partidaId), 5)

    const nuevoJugador = jugadores.agregarJugador(
      'socket-7',
      'Nuevo',
      'personaje7',
      partidaId,
      6,
    )
    assert.equal(nuevoJugador.casa, jugadorCasaLiberada)
  })

  await t.test('eliminar al último jugador limpia el estado de la partida', () => {
    for (let indice = 2; indice <= 7; indice += 1) {
      jugadores.quitarJugador(`socket-${indice}`, partidaId)
    }

    assert.equal(jugadores.quitarJugador('socket-7', partidaId), 0)
    assert.equal(jugadores.contarJugadores(partidaId), 0)
    assert.deepEqual(jugadores.listarJugadores(partidaId), [])
  })
})
