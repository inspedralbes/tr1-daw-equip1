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

import { useRealtime } from '@/composables/useRealtime.js'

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

    expect(realtime.estadoRed.value).toBe('Recuperant la partida…')
    expect(realtime.errorEntrada.value).toBeNull()
    expect(socketMock.emit).toHaveBeenCalledWith('player:join')

    eventHandlers.get('entradaRechazada')({ motivo: 'partida-no-disponible' })

    expect(realtime.estadoRed.value).toBe("No s'ha pogut recuperar la partida")
    expect(realtime.errorEntrada.value).toContain('Torna a les partides')

    eventHandlers.get('bienvenida')({
      miId: 'jugador-1',
      miCasa: 0,
      miPersonaje: 'personaje1',
      esDeNoche: false,
      jugadores: [],
    })

    expect(realtime.estadoRed.value).toBe('Connectat')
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
})
