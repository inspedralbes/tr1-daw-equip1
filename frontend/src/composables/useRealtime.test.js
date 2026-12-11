import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { eventHandlers, socketMock } = vi.hoisted(() => {
  const eventHandlers = new Map()
  return {
    eventHandlers,
    socketMock: {
      connected: false,
      on: vi.fn((event, handler) => eventHandlers.set(event, handler)),
      off: vi.fn(),
      emit: vi.fn(),
    },
  }
})

vi.mock('@/socket', () => ({ socket: socketMock }))

import { useRealtime } from './useRealtime.js'

describe('useRealtime', () => {
  beforeEach(() => {
    eventHandlers.clear()
    socketMock.on.mockClear()
    socketMock.off.mockClear()
    socketMock.emit.mockReset()
    socketMock.connected = false
    setActivePinia(createPinia())
  })

  it('mantiene la reentrada pendiente hasta recibir bienvenida', () => {
    const realtime = useRealtime()
    realtime.conectar()

    eventHandlers.get('connect')()

    expect(realtime.estadoRed.value).toBe('Recuperando partida…')
    expect(realtime.errorEntrada.value).toBeNull()
    expect(socketMock.emit).toHaveBeenCalledWith('player:join')

    eventHandlers.get('entradaRechazada')({ motivo: 'partida-no-disponible' })

    expect(realtime.estadoRed.value).toBe('No se pudo recuperar la partida')
    expect(realtime.errorEntrada.value).toContain('Vuelve a las salas')

    eventHandlers.get('bienvenida')({
      miId: 'jugador-1',
      miCasa: 0,
      miPersonaje: 'personaje1',
      esDeNoche: false,
      jugadores: [],
    })

    expect(realtime.estadoRed.value).toBe('Conectado')
    expect(realtime.errorEntrada.value).toBeNull()
  })

  it('restaura el canal de chat de un jugador muerto al reconectar', () => {
    const realtime = useRealtime()
    realtime.conectar()
    eventHandlers.get('connect')()

    eventHandlers.get('bienvenida')({
      miId: 'jugador-muerto',
      miCasa: 0,
      miPersonaje: 'personaje1',
      esDeNoche: false,
      estoyMuerto: true,
      jugadores: [],
    })

    expect(realtime.estoyMuerto.value).toBe(true)
  })

  it('un movimiento no copia la lista de jugadores; entrar o morir sí', () => {
    const realtime = useRealtime()
    const movimientos = []
    realtime.alMoverseOtroJugador((jugador) => movimientos.push(jugador))
    realtime.conectar()
    eventHandlers.get('bienvenida')({
      miId: 'yo',
      miCasa: 0,
      miPersonaje: 'personaje1',
      esDeNoche: false,
      jugadores: [{ id: 'otro', nom: 'Ana', casa: 1, x: null, y: null }],
    })
    const lista = realtime.jugadoresRemotos.value

    eventHandlers.get('jugadorMovido')({ id: 'otro', nom: 'Ana', casa: 1, x: 10, y: 20 })

    expect(realtime.jugadoresRemotos.value).toBe(lista)
    expect(lista.otro.x).toBe(10)
    expect(movimientos).toEqual([lista.otro])

    eventHandlers.get('jugadorMovido')({ id: 'otro', nom: 'Ana', casa: 1, x: 10, y: 20, muerto: true })
    expect(realtime.jugadoresRemotos.value).not.toBe(lista)
    expect(realtime.jugadoresRemotos.value.otro.muerto).toBe(true)

    const listaConMuerto = realtime.jugadoresRemotos.value
    eventHandlers.get('jugadorNuevo')({ id: 'nuevo', nom: 'Pol', casa: 2, x: null, y: null })
    expect(realtime.jugadoresRemotos.value).not.toBe(listaConMuerto)
    expect(movimientos).toHaveLength(1)
  })
})
