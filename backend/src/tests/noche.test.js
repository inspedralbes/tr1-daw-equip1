const test = require('node:test')
const assert = require('node:assert/strict')
const { crearEstadoNoche } = require('../state/noche')

test('estado de noche', async (t) => {
  await t.test('comienza de día y alterna al cambiar el momento', () => {
    const noche = crearEstadoNoche()

    assert.equal(noche.obtenerEsDeNoche(), false)
    assert.equal(noche.cambiarMomento(), true)
    assert.equal(noche.obtenerEsDeNoche(), true)
    assert.equal(noche.cambiarMomento(), false)
  })

  await t.test('guarda roles y número solo para lobos', () => {
    const noche = crearEstadoNoche()

    noche.asignarRol('lobo-1', 'lobo', 0)
    noche.asignarRol('aldeano-1', 'aldeano', 1)

    assert.equal(noche.rolDe('lobo-1'), 'lobo')
    assert.equal(noche.numeroDeLobo('lobo-1'), 0)
    assert.equal(noche.rolDe('aldeano-1'), 'aldeano')
    assert.equal(noche.numeroDeLobo('aldeano-1'), -1)
  })

  await t.test('ignora roles inválidos y devuelve valores seguros para IDs ausentes', () => {
    const noche = crearEstadoNoche()

    noche.asignarRol('jugador-1', 'bruja', 4)

    assert.equal(noche.rolDe('jugador-1'), null)
    assert.equal(noche.numeroDeLobo('jugador-1'), -1)
    assert.equal(noche.rolDe('inexistente'), null)
  })

  await t.test('al quitar un jugador elimina su rol y número de lobo', () => {
    const noche = crearEstadoNoche()
    noche.asignarRol('lobo-1', 'lobo', 2)

    noche.quitarJugador('lobo-1')

    assert.equal(noche.rolDe('lobo-1'), null)
    assert.equal(noche.numeroDeLobo('lobo-1'), -1)
  })
})
