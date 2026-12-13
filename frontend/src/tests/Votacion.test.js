import { beforeEach, describe, expect, it, vi } from 'vitest'

const { eventHandlers, socketMock } = vi.hoisted(() => {
  const eventHandlers = new Map()
  return {
    eventHandlers,
    socketMock: {
      id: 'jugador-local',
      on: vi.fn((event, handler) => eventHandlers.set(event, handler)),
      off: vi.fn(),
    },
  }
})

vi.mock('@/socket', () => ({ socket: socketMock }))
vi.mock('@/game/Personajes.js', () => ({ ponerAspecto: vi.fn() }))

import { Votacion } from '@/game/Votacion.js'
import { ponerAspecto } from '@/game/Personajes.js'
import { EVENTOS } from '@/game/eventos.js'

function crearEscena() {
  return {
    jugador: null,
    enCama: true,
    dialogoAbierto: false,
    game: {
      events: {
        emit: vi.fn(),
      },
    },
    cameras: {
      main: {
        startFollow: vi.fn(),
      },
    },
  }
}

describe('Votacion', () => {
  beforeEach(() => {
    eventHandlers.clear()
    socketMock.on.mockClear()
    socketMock.off.mockClear()
    ponerAspecto.mockClear()
  })

  it('conserva el teletransporte hasta que Phaser crea al jugador', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, {})
    const fase = eventHandlers.get('votacion:fase')

    fase({ fase: 'debate', orden: ['jugador-local'] })

    const jugador = {
      forma: 'lobo',
      body: {
        enable: false,
        reset: vi.fn(),
      },
    }
    escena.jugador = jugador
    votacion.aplicarOrdenPendiente()

    expect(jugador.body.reset).toHaveBeenCalledWith(624, 414)
    expect(jugador.body.enable).toBe(true)
    expect(jugador.direccion).toBe('izquierda')
    expect(jugador.forma).toBe('aldeano')
    expect(ponerAspecto).toHaveBeenCalledWith(jugador, {
      forma: 'aldeano',
      direccion: 'izquierda',
      andando: false,
      durmiendo: false,
    })
    expect(escena.game.events.emit).toHaveBeenCalledWith(EVENTOS.CAMBIO_FORMA, 'aldeano')
    expect(escena.enCama).toBe(false)
    expect(escena.dialogoAbierto).toBe(true)
    expect(escena.cameras.main.startFollow).toHaveBeenCalledWith(jugador, true, 1, 1)
  })

  it('descarta el teletransporte pendiente si el debate termina antes de crear al jugador', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, {})
    const fase = eventHandlers.get('votacion:fase')

    fase({ fase: 'debate', orden: ['jugador-local'] })
    fase({ fase: 'dia' })

    const jugador = {
      forma: 'lobo',
      body: {
        enable: false,
        reset: vi.fn(),
      },
    }
    escena.jugador = jugador
    votacion.aplicarOrdenPendiente()

    expect(jugador.body.reset).not.toHaveBeenCalled()
    expect(escena.dialogoAbierto).toBe(false)
  })

  it('aplica la posición autoritativa del servidor al personaje local', () => {
    const escena = crearEscena()
    const jugador = {
      body: {
        enable: false,
        reset: vi.fn(),
      },
    }
    escena.jugador = jugador
    const votacion = new Votacion(escena, {})
    const jugadorMovido = eventHandlers.get('jugadorMovido')

    jugadorMovido({
      id: 'otro-jugador',
      x: 100,
      y: 200,
      dir: 'abajo',
      posicionFija: true,
    })
    jugadorMovido({
      id: 'jugador-local',
      x: 300,
      y: 400,
      dir: 'izquierda',
      posicionFija: false,
    })
    expect(jugador.body.reset).not.toHaveBeenCalled()

    jugadorMovido({
      id: 'jugador-local',
      x: 300,
      y: 400,
      dir: 'izquierda',
      posicionFija: true,
    })

    expect(jugador.body.reset).toHaveBeenCalledWith(300, 400)
    expect(jugador.direccion).toBe('izquierda')
    expect(jugador.forma).toBe('aldeano')
    expect(escena.dialogoAbierto).toBe(true)
    expect(escena.cameras.main.startFollow).toHaveBeenCalledWith(jugador, true, 1, 1)
  })

  it('conserva la posición autoritativa hasta que Phaser crea al jugador', () => {
    const escena = crearEscena()
    const votacion = new Votacion(escena, {})
    const jugadorMovido = eventHandlers.get('jugadorMovido')

    jugadorMovido({
      id: 'jugador-local',
      x: 300,
      y: 400,
      dir: 'izquierda',
      posicionFija: true,
    })

    const jugador = {
      body: {
        enable: false,
        reset: vi.fn(),
      },
    }
    escena.jugador = jugador
    votacion.aplicarPosicionPendiente()

    expect(jugador.body.reset).toHaveBeenCalledWith(300, 400)
    expect(jugador.direccion).toBe('izquierda')
  })

  it('espera a que el cuerpo de Phaser esté disponible antes de aplicar la posición', () => {
    const escena = crearEscena()
    escena.jugador = {}
    const votacion = new Votacion(escena, {})
    const jugadorMovido = eventHandlers.get('jugadorMovido')
    const fase = eventHandlers.get('votacion:fase')

    expect(() => {
      jugadorMovido({
        id: 'jugador-local',
        x: 300,
        y: 400,
        dir: 'izquierda',
        posicionFija: true,
      })
      fase({ fase: 'debate', orden: ['jugador-local'] })
    }).not.toThrow()
    expect(votacion.posicionPendiente).toEqual({
      x: 300,
      y: 400,
      dir: 'izquierda',
      forma: undefined,
    })

    const jugador = {
      body: {
        enable: false,
        reset: vi.fn(),
      },
    }
    escena.jugador = jugador
    votacion.aplicarOrdenPendiente()
    votacion.aplicarPosicionPendiente()

    expect(jugador.body.reset).toHaveBeenLastCalledWith(300, 400)
    expect(votacion.posicionPendiente).toBeNull()
  })
})
