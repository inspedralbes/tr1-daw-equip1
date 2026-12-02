<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { socket } from '@/socket'

const router = useRouter()
const store = usePartidasStore()

const esAdmin = computed(() => store.salaActual?.admin === socket.id)
const miJugador = computed(() =>
  store.salaActual?.jugadores.find(j => j.id === socket.id)
)
const todosEligieron = computed(() =>
  store.salaActual?.jugadores.every(j => j.skin)
)
const errorSkin = ref('')
const seleccionando = ref(false)
const irAPlaza = () => router.push('/plaza')

function jugadorConSkin(skin) {
  return store.salaActual.jugadores.find(j => j.skin === skin)
}

async function elegirSkin(skin) {
  errorSkin.value = ''
  seleccionando.value = true
  const respuesta = await store.elegirSkin(skin)
  seleccionando.value = false
  if (respuesta.error) errorSkin.value = respuesta.error
}

function abandonar() {
  store.abandonar()
  router.push('/salas')
}

onMounted(() => {
  // si recargan la página se pierde la sala: volver a /salas
  if (!store.salaActual) return router.replace('/salas')
  socket.on('sala:comenzada', irAPlaza)
})

onUnmounted(() => socket.off('sala:comenzada', irAPlaza))
</script>

<template>
  <div v-if="store.salaActual">
    <h1>{{ store.salaActual.titulo }}</h1>
    <p>Código de la partida: <strong>{{ store.salaActual.codigo }}</strong></p>

    <h2>Elige tu personaje</h2>
    <p>Los personajes elegidos por otros jugadores no están disponibles.</p>
    <p v-if="errorSkin" role="alert">{{ errorSkin }}</p>
    <div class="skins">
      <button
        v-for="skin in store.salaActual.skinsDisponibles"
        :key="skin"
        class="skin"
        :class="{ elegida: miJugador?.skin === skin }"
        :disabled="seleccionando || (jugadorConSkin(skin) && miJugador?.skin !== skin)"
        @click="elegirSkin(skin)"
      >
        <span class="retrato">
          <img :src="`/assets/pueblo/personajes/${skin}/D_Idle.png`" :alt="skin" />
        </span>
        <span>{{ skin.charAt(0).toUpperCase() + skin.slice(1) }}</span>
        <small v-if="miJugador?.skin === skin">Tu personaje</small>
        <small v-else-if="jugadorConSkin(skin)">
          Elegido por {{ jugadorConSkin(skin).nom }}
        </small>
        <small v-else>Disponible</small>
      </button>
    </div>

    <h2>Jugadores {{ store.salaActual.jugadores.length }}/{{ store.salaActual.max }}</h2>
    <ul>
      <li v-for="j in store.salaActual.jugadores" :key="j.id">
        {{ j.nom }}
        <span v-if="j.skin">— {{ j.skin }}</span>
        <span v-if="j.id === store.salaActual.admin">(anfitrión)</span>
      </li>
    </ul>

    <p v-if="esAdmin && !todosEligieron">Todos los jugadores deben elegir un personaje para comenzar.</p>
    <button v-if="esAdmin" :disabled="!todosEligieron" @click="store.comenzar()">Comenzar</button>
    <button @click="abandonar">Abandonar</button>
  </div>
</template>

<style scoped>
.skins {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 1rem 0;
}

.skin {
  display: grid;
  justify-items: center;
  gap: 0.25rem;
  min-width: 6rem;
  padding: 0.5rem;
}

.skin:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.skin.elegida {
  outline: 2px solid #42b983;
}

.retrato {
  width: 48px;
  height: 48px;
  overflow: hidden;
}

.retrato img {
  display: block;
  width: auto;
  height: 48px;
  max-width: none;
}
</style>