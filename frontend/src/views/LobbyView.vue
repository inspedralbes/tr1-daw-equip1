<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { reproducirSonido } from '@/sonidosUI.js'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useMediaStore } from '@/stores/media'
import { socket } from '@/socket'
import FondoPueblo from '@/components/FondoPueblo.vue';
import ConfigDispositivos from '@/components/ConfigDispositivos.vue'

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

// Cuando el servidor confirma que me he marcado como listo suena "mark-ready";
// al desmarcarme, el clic normal de los botones
watch(() => miJugador.value?.listo, (listo, antes) => {
  if (antes === undefined) return // acaba de cargar la sala: no es un cambio mío
  reproducirSonido(listo ? 'mark-ready' : 'button')
})

// Todos acaban de quedar listos para empezar
watch(totsListos, (listos, antes) => {
  if (listos && !antes) reproducirSonido('all-ready')
})

function jugadorConSkin(skin) {
  return store.salaActual.jugadores.find(j => j.skin === skin)
}

function nombrePersonaje(skin) {
  return skin.replace('personaje', 'Personatge ')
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
    <FondoPueblo />
    <section class="lobby-content">
      <header class="lobby-heading">
        <p class="lobby-eyebrow">PLAÇA CENTRAL · SALA D'ESPERA</p>
        <h1>{{ store.salaActual.titulo }}</h1>
        <p class="lobby-code">
          Codi de la partida
          <strong>{{ store.salaActual.codigo }}</strong>
        </p>
      </header>
      <p v-if="media.estat === 'denegat'" class="lobby-alert" role="alert">
        No s'ha pogut accedir a la càmera ni al micròfon. Podràs continuar a la sala, però no podràs fer servir
        aquests dispositius.
      </p>

      <h2 class="skin-heading">Tria el teu personatge</h2>
      <p class="skin-description">Els personatges triats per altres jugadors no estan disponibles.</p>
      <p v-if="errorSkin" class="lobby-alert" role="alert">{{ errorSkin }}</p>
      <div class="skins">
        <button v-for="skin in store.salaActual.skinsDisponibles" :key="skin" class="skin"
          :class="{ elegida: miJugador?.skin === skin }"
          :disabled="seleccionando || (jugadorConSkin(skin) && miJugador?.skin !== skin)" @click="elegirSkin(skin)">
          <span class="retrato">
            <img :src="`/assets/pueblo/personajes/${skin}/D_Idle.png`" :alt="nombrePersonaje(skin)" />
          </span>
          <span class="skin-name">{{ nombrePersonaje(skin) }}</span>
          <small v-if="miJugador?.skin === skin" class="skin-state">El teu personatge</small>
          <small v-else-if="jugadorConSkin(skin)" class="skin-state">
            Triat per {{ jugadorConSkin(skin).nom }}
          </small>
          <small v-else class="skin-state">Disponible</small>
        </button>
      </div>

      <section class="players-section" aria-labelledby="players-title">
        <h2 id="players-title" class="players-heading">
          Jugadors
          <span class="player-count">
            {{ store.salaActual.jugadores.length }} / {{ store.salaActual.max }}
          </span>
        </h2>
        <ul class="player-list">
          <li v-for="j in store.salaActual.jugadores" :key="j.id" class="player-card">
            <span class="player-name">{{ j.nom }}</span>
            <span v-if="j.skin" class="player-skin">{{ nombrePersonaje(j.skin) }}</span>
            <span v-if="j.id === store.salaActual.admin" class="host-tag">Amfitrió</span>
            <span class="ready-tag" :class="{ 'is-ready': j.listo }">
              {{ j.listo ? 'A punt' : 'No a punt' }}
            </span>
          </li>
        </ul>
      </section>

      <ConfigDispositivos v-if="media.estat !== 'denegat'" />

      <p v-if="!miJugador?.skin" class="lobby-hint">
        Tria un personatge abans de marcar-te com a preparat.
      </p>

      <p v-if="errorPartida" class="lobby-alert" role="alert">{{ errorPartida }}</p>
      <footer class="lobby-actions">
        <button class="lobby-button button-ready" data-sin-sonido :disabled="!miJugador?.skin"
          @click="store.cambiarEstadoListo(!miJugador.listo)">
          {{ miJugador?.listo ? 'Desmarcar com a preparat' : 'Marcar com a preparat' }}
        </button>
        <button v-if="esAdmin" class="lobby-button button-start" :disabled="iniciando || !totsListos" @click="comenzar">
          {{ iniciando ? 'Començant…' : 'Començar la partida' }}
        </button>
        <button class="lobby-button button-leave" @click="abandonar">Abandonar</button>
      </footer>
    </section>
  </main>
</template>

<style scoped>
.lobby-screen {
  --ink: #1b213b;
  --wood: #8a5028;
  --forest: #4c8237;
  --brick: #bf2a23;
  --sand: #d6aa69;
  --cream: #f7f5ec;

  position: fixed;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  overflow-y: auto;
  padding: 28px 20px;
  color: var(--cream);
  font-family: 'Pixelify Sans', 'Courier New', monospace;
  isolation: isolate;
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

.lobby-heading {
  margin-bottom: 24px;
  color: var(--cream);
  text-align: center;
  text-shadow: 2px 2px 2px var(--ink);
}

.lobby-eyebrow {
  color: var(--sand);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
}

.lobby-heading h1 {
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: clamp(18px, 4vw, 28px);
}

.lobby-code {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 12px;
}

.lobby-code strong {
  min-width: 5ch;
  padding: 4px 10px;
  border: 2px solid var(--wood);
  background: var(--cream);
  box-shadow: 2px 2px 0 var(--ink);
  color: var(--ink);
  font-size: 20px;
  text-shadow: none;
}

.lobby-alert,
.lobby-hint {
  margin-top: 12px;
  padding: 10px 14px;
  border: 3px solid var(--brick);
  background: #f0e5cc;
  color: #76251e;
  text-align: center;
}

.lobby-hint {
  border-color: var(--sand);
  color: var(--ink);
}

.lobby-button {
  padding: 10px 16px;
  border: 3px solid var(--ink);
  box-shadow: 0 4px 0 var(--ink);
  color: var(--cream);
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.lobby-button:disabled {
  cursor: not-allowed;
  filter: grayscale(0.7);
  opacity: 0.65;
}

.button-ready {
  background: var(--forest);
}

.button-start {
  background: var(--brick);
}

.button-leave {
  background: var(--wood);
}

.skin-heading {
  margin-bottom: 4px;
  color: var(--cream);
  text-shadow: 2px 2px 2px var(--ink);
}

.skin-description {
  margin-bottom: 12px;
  color: var(--cream);
  text-shadow: 1px 2px var(--ink);
}

.skins {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 12px;
  margin: 1rem 0;
}

.skin {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 5px;
  min-width: 0;
  min-height: 142px;
  padding: 10px 6px;
  border: 5px solid var(--wood);
  outline: 2px solid var(--ink);
  background: #e8dcc1;
  box-shadow: inset 0 0 0 3px #ead9b5, inset 0 0 0 5px var(--sand), 0 4px 0 var(--ink);
  color: var(--ink);
  cursor: pointer;
  font: inherit;
  transition: transform 120ms ease, background-color 120ms ease;
}

.skin:not(:disabled):hover {
  transform: translateY(-2px);
  background: var(--cream);
}

.skin:disabled {
  cursor: not-allowed;
  filter: grayscale(0.7);
  opacity: 0.62;
}

.skin.elegida {
  border-color: var(--forest);
  background: #f0e5cc;
  box-shadow: inset 0 0 0 3px var(--sand), inset 0 0 0 5px var(--forest), 0 4px 0 var(--ink);
}

.skin:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 3px;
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

.skin-name,
.skin-state {
  display: block;
  width: 100%;
  overflow-wrap: anywhere;
  text-align: center;
  line-height: 1.2;
}

.skin-name {
  font-weight: 600;
}

.skin-state {
  color: #66523e;
  font-size: 12px;
}

.players-section {
  margin-top: 24px;
}

.players-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  color: var(--cream);
  text-shadow: 2px 2px 2px var(--ink);
}

.player-count {
  padding: 3px 9px;
  border: 2px solid var(--wood);
  background: var(--cream);
  box-shadow: 2px 2px 0 var(--ink);
  color: var(--ink);
  font-size: 16px;
  text-shadow: none;
}

.player-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 10px;
  padding: 0;
  list-style: none;
}

.player-card {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  align-items: center;
  gap: 7px;
  padding: 10px;
  border: 4px solid var(--wood);
  outline: 1px solid var(--ink);
  background: #e8dcc1;
  box-shadow: inset 0 0 0 3px #ead9b5, 0 3px 0 var(--ink);
}

.player-name {
  overflow: hidden;
  flex: 1 1 100%;
  color: var(--ink);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-skin,
.host-tag,
.ready-tag {
  flex: 0 0 auto;
  padding: 2px 5px;
  border: 1px solid var(--wood);
  background: var(--cream);
  font-size: 12px;
}

.player-skin {
  color: var(--ink);
}

.host-tag {
  color: var(--wood);
}

.ready-tag {
  color: var(--brick);
}

.ready-tag.is-ready {
  color: var(--forest);
}

.lobby-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 20px;
}

.lobby-button {
  transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
}

.lobby-button:hover:not(:disabled) {
  filter: brightness(1.1);
  transform: translateY(-2px);
  box-shadow: 0 6px 0 var(--ink);
}

.lobby-button:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 2px 0 var(--ink);
}

.lobby-button:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 3px;
}

@media (max-width: 520px) {
  .lobby-screen {
    align-items: start;
    padding: 20px 14px;
  }

  .player-list {
    grid-template-columns: 1fr;
  }

  .lobby-actions {
    display: grid;
  }

  .lobby-button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {

  .skin,
  .lobby-button {
    transition: none;
  }
}
</style>