import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'
import { validarAcceso } from '@/router/guards'

vi.mock('@/socket', () => ({
  socket: {
    on: vi.fn(),
    emit: vi.fn()
  }
}))

describe('router access guards', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => ''),
      setItem: vi.fn(),
      removeItem: vi.fn()
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function navigate(meta) {
    return validarAcceso({ matched: [{ meta }] })
  }

  it('sends visitors without a valid name to login', () => {
    const route = navigate({ requiresName: true })

    expect(route).toEqual({ name: 'login' })
  })

  it('requires a name even if a stale room exists', () => {
    usePartidasStore().salaActual = { id: 12 }

    const route = navigate({ requiresName: true, requiresRoom: true })

    expect(route).toEqual({ name: 'login' })
  })

  it('sends visitors without a room back to the room list', () => {
    useUserStore().guardarUsuari('Laia')

    const route = navigate({ requiresName: true, requiresRoom: true })

    expect(route).toEqual({ name: 'salas' })
  })

  it('allows the game only when a player name and room are present', () => {
    useUserStore().guardarUsuari('Laia')
    usePartidasStore().salaActual = { id: 12 }

    const route = navigate({ requiresName: true, requiresRoom: true })

    expect(route).toBeUndefined()
  })

  it('does not require a name for the login route', () => {
    expect(navigate({})).toBeUndefined()
  })
})
