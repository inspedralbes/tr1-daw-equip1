import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { eventHandlers, socketMock } = vi.hoisted(() => {
  const eventHandlers = new Map()
  return {
    eventHandlers,
    socketMock: {
      on: vi.fn((event, handler) => eventHandlers.set(event, handler)),
      emit: vi.fn(),
    },
  }
})

vi.mock('@/socket', () => ({ socket: socketMock }))

import { usePartidasStore } from '@/stores/partidas'

describe('usePartidasStore', () => {
  beforeEach(() => {
    eventHandlers.clear()
    socketMock.on.mockClear()
    socketMock.emit.mockReset()
    setActivePinia(createPinia())
  })

  it('actualiza la lista recibida por Socket.IO y puede solicitarla', () => {
    const store = usePartidasStore()
    const salas = [{ id: 1, titulo: 'Sala pública' }]

    eventHandlers.get('partidas:lista')(salas)
    store.cargarLista()

    expect(store.partidas).toEqual(salas)
    expect(socketMock.emit).toHaveBeenCalledWith('partidas:solicitarLista')
  })

  it('guarda una partida creada y limpia el rol anterior', async () => {
    const store = usePartidasStore()
    const sala = { id: 12, titulo: 'Nueva sala' }
    store.rolActual = 'lobo'
    store.rolPartidaId = 8
    socketMock.emit.mockImplementation((evento, datos, nom, callback) => {
      callback(sala)
    })

    await expect(store.crear({ titulo: sala.titulo }, 'Laia')).resolves.toEqual(sala)

    expect(store.salaActual).toEqual(sala)
    expect(store.rolActual).toBeNull()
    expect(store.rolPartidaId).toBeNull()
  })

  it('no reemplaza la sala actual cuando el servidor rechaza unirse', async () => {
    const store = usePartidasStore()
    const salaActual = { id: 3, titulo: 'Sala actual' }
    const error = { error: 'La partida no existeix' }
    store.salaActual = salaActual
    socketMock.emit.mockImplementation((evento, datos, nom, callback) => {
      callback(error)
    })

    await expect(store.unirse({ id: 99 }, 'Pol')).resolves.toEqual(error)

    expect(store.salaActual).toEqual(salaActual)
  })

  it('abandona la sala y limpia sala y rol locales', () => {
    const store = usePartidasStore()
    store.salaActual = { id: 5 }
    store.rolActual = 'persona'
    store.rolPartidaId = 5

    store.abandonar()

    expect(socketMock.emit).toHaveBeenCalledWith('partidas:abandonar')
    expect(store.salaActual).toBeNull()
    expect(store.rolActual).toBeNull()
    expect(store.rolPartidaId).toBeNull()
  })
})
