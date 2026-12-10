import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import PlazaView from '@/views/PlazaView.vue'
import SalasView from '@/views/SalasView.vue'
import CrearSalaView from '@/views/CrearSalaView.vue'
import LobbyView from '@/views/LobbyView.vue'
import { validarAcceso } from './guards'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'login', component: LoginView },
    {
      path: '/plaza',
      name: 'plaza',
      component: PlazaView,
      meta: { requiresName: true, requiresRoom: true }
    },
    {
      path: '/partida',
      name: 'partida',
      component: PlazaView,
      meta: { requiresName: true, requiresRoom: true }
    },
    { path: '/salas', name: 'salas', component: SalasView, meta: { requiresName: true } },
    { path: '/crear', name: 'crear', component: CrearSalaView, meta: { requiresName: true } },
    {
      path: '/lobby',
      name: 'lobby',
      component: LobbyView,
      meta: { requiresName: true, requiresRoom: true }
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'salas' } }
  ]
})

router.beforeEach(validarAcceso)

export default router