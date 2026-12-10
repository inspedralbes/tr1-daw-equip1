import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from './user'

describe('useUserStore', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => 'Laia'),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    })
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clears the stored name', () => {
    const user = useUserStore()

    user.limpiarNom()

    expect(user.nom).toBe('')
    expect(localStorage.removeItem).toHaveBeenCalledWith('nom')
  })
})
