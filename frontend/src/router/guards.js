import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'

export function validarAcceso(to) {
  const user = useUserStore()
  const name = user.nom.trim()
  const hasValidName = name.length >= 2 && name.length <= 15

  if (to.matched.some((route) => route.meta.requiresName) && !hasValidName) {
    return { name: 'login' }
  }

  if (
    to.matched.some((route) => route.meta.requiresRoom) &&
    !usePartidasStore().salaActual
  ) {
    return { name: hasValidName ? 'salas' : 'login' }
  }
}
