<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'

const codigo = ref('')
const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()

onMounted(() => store.cargarLista())

const partidasPublicas = computed(() =>
  store.partidas.filter((p) => p.tipo === 'publica')
)

function contarJugadores(p) {
  return Array.isArray(p.jugadores) ? p.jugadores.length : (p.jugadores ?? 0)
}

function nombresJugadores(p) {
  if (!Array.isArray(p.jugadores)) return ''
  return p.jugadores
    .map((jugador) => typeof jugador === 'string' ? jugador : jugador.nom)
    .filter(Boolean)
    .join(', ')
}

async function entrar(id) {
  const res = await store.unirse({ id }, user.nom)
  if (res?.error) return alert(res.error)
  router.push('/lobby')
}

async function unirse() {
  if (!codigo.value.trim()) return
  const res = await store.unirse({ codigo: codigo.value.trim() }, user.nom)
  if (res?.error) return alert(res.error)
  router.push('/lobby')
}

const crear = () => router.push('/crear')
</script>

<template>
  <div>
    <form @submit.prevent="unirse">
      <input v-model="codigo" placeholder="Código" />
      <button type="submit">Unirse</button>
    </form>

    <h2>Partidas públicas</h2>

    <p v-if="partidasPublicas.length === 0">No hay partidas públicas disponibles</p>

    <ul v-else>
      <li v-for="p in partidasPublicas" :key="p.id">
        <button
          :disabled="contarJugadores(p) >= p.max"
          @click="entrar(p.id)"
        >
          {{ p.titulo }} ({{ contarJugadores(p) }}/{{ p.max }})
          <span v-if="nombresJugadores(p)"> · {{ nombresJugadores(p) }}</span>
        </button>
      </li>
    </ul>

    <div>
      <button @click="crear">Crear</button>
    </div>
  </div>
</template>