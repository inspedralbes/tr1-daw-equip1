import { beforeEach, describe, expect, it, vi } from 'vitest'

// Un socket de mentira que funciona como el de socket.io: si un listener lanza un error,
// los que van detrás ya no se ejecutan (así se reproduce el fallo de la escena antigua).
const { socketMock, listeners } = vi.hoisted(() => {
  const listeners = new Map()
  const socketMock = {
    id: 'yo',
    on(evento, fn) {
      if (!listeners.has(evento)) listeners.set(evento, [])
      listeners.get(evento).push(fn)
    },
    off(evento, fn) {
      const lista = listeners.get(evento) ?? []
      const i = lista.indexOf(fn)
      if (i !== -1) lista.splice(i, 1)
    },
    recibir(evento, datos) {
      for (const fn of [...(listeners.get(evento) ?? [])]) fn(datos)
    },
  }
  return { socketMock, listeners }
})

vi.mock('../socket.js', () => ({ socket: socketMock }))

import { CENTRO, PUNTOS_PLAZA, Votacion, puntoDeLaPlaza } from './Votacion.js'

// Lo mínimo de una escena de Phaser con mi jugador
function crearEscena({ forma = 'aldeano', x = 100, y = 100 } = {}) {
  const jugador = {
    x,
    y,
    forma,
    direccion: 'abajo',
    body: {
      enable: true,
      reset(nx, ny) {
        jugador.x = nx
        jugador.y = ny
      },
    },
  }
  return {
    jugador,
    estoyMuerto: false,
    enCama: false,
    dialogoAbierto: false,
    cameras: { main: { startFollow: vi.fn() } },
  }
}

function distanciaAlPozo(punto) {
  return Math.hypot(punto.x - CENTRO.x, punto.y - CENTRO.y)
}

describe('Votacion', () => {
  beforeEach(() => {
    listeners.clear()
  })

  it('en el debate me lleva a mi sitio de la redonda y me deja fijo', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['otro', 'yo'] })

    const esperado = puntoDeLaPlaza(1, 2)
    expect([escena.jugador.x, escena.jugador.y]).toEqual([esperado.x, esperado.y])
    expect(votacion.estoyFijo).toBe(true)
  })

  it('también lleva al lobo a la plaza, aunque esté en forma de lobo', () => {
    const escena = crearEscena({ forma: 'lobo', x: 900, y: 50 })
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo', 'a', 'b'] })

    expect(PUNTOS_PLAZA).toContainEqual({ x: escena.jugador.x, y: escena.jugador.y })
    expect(votacion.estoyFijo).toBe(true)
  })

  it('cerrar una ventana (pozo, tablón) no me suelta de la votación', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, null)
    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo'] })

    // Lo que hace PuebloScene al cerrar un diálogo
    escena.dialogoAbierto = false

    expect(votacion.estoyFijo).toBe(true)
  })

  it('el listener de una escena antigua no impide que la nueva vaya a la plaza', () => {
    // Escena de la partida anterior: Phaser la ha destruido y su sprite ya no tiene body
    const vieja = crearEscena()
    new Votacion(vieja, null)
    vieja.jugador.body = undefined

    const nueva = crearEscena({ forma: 'lobo' })
    const votacion = new Votacion(nueva, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo'] })

    expect(votacion.estoyFijo).toBe(true)
    expect([nueva.jugador.x, nueva.jugador.y]).toEqual([PUNTOS_PLAZA[0].x, PUNTOS_PLAZA[0].y])
  })

  it('destruir() quita el listener del socket', () => {
    const votacion = new Votacion(crearEscena(), null)
    votacion.destruir()
    expect(listeners.get('votacion:fase')).toHaveLength(0)
  })

  it('si el jugador aún no existe, va a la plaza en cuanto se crea', () => {
    const escena = crearEscena()
    const jugador = escena.jugador
    escena.jugador = null
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo', 'otro'] })
    expect(votacion.estoyFijo).toBe(false)

    escena.jugador = jugador
    votacion.alCrearJugador()
    expect(votacion.estoyFijo).toBe(true)
    expect(PUNTOS_PLAZA).toContainEqual({ x: jugador.x, y: jugador.y })
  })

  it('si me pierdo el debate, la fase de votar también me lleva a la plaza', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'votando', orden: ['yo'], candidatos: [] })

    expect(votacion.estoyFijo).toBe(true)
  })

  it('si estoy vivo pero no salgo en el orden (me he reconectado), voy igualmente', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['a', 'b', 'c'] })

    expect(votacion.estoyFijo).toBe(true)
    // Los sitios que ocupan los otros tres (ellos sí salen en el orden de 3)
    const ocupados = [0, 1, 2].map((i) => puntoDeLaPlaza(i, 3))
    expect(ocupados).not.toContainEqual({ x: escena.jugador.x, y: escena.jugador.y })
  })

  it('los muertos se quedan donde están', () => {
    const escena = crearEscena()
    escena.estoyMuerto = true
    const votacion = new Votacion(escena, null)

    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['a'] })

    expect(votacion.estoyFijo).toBe(false)
    expect([escena.jugador.x, escena.jugador.y]).toEqual([100, 100])
  })

  it('colocar() me devuelve a mi sitio si algo me ha movido durante la votación', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, null)
    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo'] })

    // Por ejemplo, volverALaPuerta() o convertirEnLobo() al cambiar de momento
    escena.jugador.body.reset(10, 10)
    votacion.colocar()

    expect([escena.jugador.x, escena.jugador.y]).toEqual([PUNTOS_PLAZA[0].x, PUNTOS_PLAZA[0].y])
  })

  it('de noche o al empezar el día me suelta', () => {
    const votacion = new Votacion(crearEscena(), null)
    socketMock.recibir('votacion:fase', { fase: 'debate', orden: ['yo'] })

    socketMock.recibir('votacion:fase', { fase: 'noche' })

    expect(votacion.estoyFijo).toBe(false)
  })
})

describe('puntoDeLaPlaza', () => {
  it('reparte a los jugadores en sitios distintos alrededor del pozo', () => {
    for (let total = 1; total <= 8; total++) {
      const puntos = Array.from({ length: total }, (_, i) => puntoDeLaPlaza(i, total))
      const distintos = new Set(puntos.map((p) => `${p.x},${p.y}`))
      expect(distintos.size).toBe(total)
      for (const punto of puntos) {
        expect(distanciaAlPozo(punto)).toBeGreaterThan(30)
      }
    }
  })

  it('con pocos jugadores los separa: con 4 usa uno de cada dos sitios', () => {
    const puntos = [0, 1, 2, 3].map((i) => puntoDeLaPlaza(i, 4))
    expect(puntos).toEqual([PUNTOS_PLAZA[0], PUNTOS_PLAZA[2], PUNTOS_PLAZA[4], PUNTOS_PLAZA[6]])
  })
})
