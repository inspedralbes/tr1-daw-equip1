<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useMediaStore } from '@/stores/media'
import { socket } from '@/socket'

const router = useRouter()
const store = usePartidasStore()
const media = useMediaStore()

const esAdmin = computed(() => store.salaActual?.admin === socket.id)
const miJugador = computed(() =>
  store.salaActual?.jugadores.find(j => j.id === socket.id)
)
const errorSkin = ref('')
const errorPartida = ref('')
const seleccionando = ref(false)
const iniciando = ref(false)
const totsListos = computed(() =>
  Boolean(store.salaActual?.jugadores.length) &&
  store.salaActual.jugadores.every((j) => j.skin && j.listo)
)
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

async function comenzar() {
  errorPartida.value = ''
  iniciando.value = true
  const respuesta = await store.comenzar()
  iniciando.value = false
  if (respuesta?.error) errorPartida.value = respuesta.error
}

function abandonar() {
  store.abandonar()
  router.push('/salas')
}

async function activarDispositius() {
  try {
    const nouStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    nouStream.getTracks().forEach((pista) => pista.stop())
    media.guardarEstat('concedit')
  } catch (error) {
    media.guardarEstat('denegat')
  }
}

onMounted(() => {
  // si recargan la página se pierde la sala: volver a /salas
  if (!store.salaActual) return router.replace('/salas')
  if (media.estat === 'pendent') activarDispositius()
  socket.on('sala:comenzada', irAPlaza)
})

onUnmounted(() => socket.off('sala:comenzada', irAPlaza))
</script>

<template>
  <main v-if="store.salaActual" class="lobby-screen">
    <div class="lobby-backdrop" aria-hidden="true"></div>
    <section class="lobby-content">
      <h1>{{ store.salaActual.titulo }}</h1>
      <p>Código de la partida: <strong>{{ store.salaActual.codigo }}</strong></p>
      <p v-if="media.estat === 'denegat'" role="alert">
        No se ha podido acceder a la cámara ni al micrófono. Podrás seguir en la sala, pero no podrás usar esos dispositivos.
      </p>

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
          <span> — {{ j.listo ? 'Listo' : 'No listo' }}</span>
        </li>
      </ul>

      <button
        :disabled="!miJugador?.skin"
        @click="store.cambiarEstadoListo(!miJugador.listo)"
      >
        {{ miJugador?.listo ? 'Marcar como no listo' : 'Marcar como listo' }}
      </button>
      <p v-if="!miJugador?.skin">Elige un personaje antes de marcarte como listo.</p>

      <p v-if="errorPartida" role="alert">{{ errorPartida }}</p>
      <button
        v-if="esAdmin"
        :disabled="iniciando || !totsListos"
        @click="comenzar"
      >
        Comenzar
      </button>
      <button @click="abandonar">Abandonar</button>
    </section>
  </main>
</template>

<style scoped>
.lobby-screen {
  position: fixed;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  overflow-y: auto;
  padding: 28px 20px;
  color: #f7f5ec;
  isolation: isolate;
}

.lobby-backdrop {
  position: fixed;
  z-index: -2;
  inset: -12px;
  background: url('/assets/pueblo/fondo-salas.png') center / cover;
  filter: blur(2px) brightness(0.72) saturate(0.78);
  transform: scale(1.025);
}

.lobby-screen::before {
  position: fixed;
  z-index: -1;
  inset: 0;
  background: rgba(27, 33, 59, 0.32);
  content: '';
}

.lobby-content {
  position: relative;
  z-index: 0;
  width: min(100%, 980px);
}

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