import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '@/stores/user'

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

  it('saves a tester login with its token', () => {
    localStorage.getItem.mockReturnValue(null)
    const user = useUserStore()
    expect(user.esTester).toBe(false)

    user.guardarTester('tester1', 'token-firmado')

    expect(user.nom).toBe('tester1')
    expect(user.token).toBe('token-firmado')
    expect(user.esTester).toBe(true)
    expect(localStorage.setItem).toHaveBeenCalledWith('nom', 'tester1')
    expect(localStorage.setItem).toHaveBeenCalledWith('tokenTester', 'token-firmado')
  })

  it('clearing the name also leaves tester mode', () => {
    const user = useUserStore()
    user.guardarTester('tester1', 'token-firmado')

    user.limpiarNom()

    expect(user.token).toBe('')
    expect(user.esTester).toBe(false)
    expect(localStorage.removeItem).toHaveBeenCalledWith('tokenTester')
  })
})
