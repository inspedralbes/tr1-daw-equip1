<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'
import FondoPueblo from '@/components/FondoPueblo.vue';

const codigo = ref('')
const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()
const errorPartida = ref('')
const errorNombre = ref('')
const nombreAlternativo = ref(user.nom)
const mostrarCambioNombre = ref(false)
const uniendo = ref(false)

const ERROR_NOMBRE_REPETIDO = 'Ese nombre ya está en uso en esta partida. Elige otro.'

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

async function intentarUnirse(datos) {
  errorPartida.value = ''
  errorNombre.value = ''
  mostrarCambioNombre.value = false
  uniendo.value = true
  let res
  try {
    res = await store.unirse(datos, user.nom)
  } finally {
    uniendo.value = false
  }
  if (res?.error) {
    errorPartida.value = res.error
    if (res.error === ERROR_NOMBRE_REPETIDO) {
      nombreAlternativo.value = user.nom
      mostrarCambioNombre.value = true
    }
    return
  }
  router.push('/lobby')
}

async function entrar(id) {
  await intentarUnirse({ id })
}

async function unirse() {
  if (!codigo.value.trim()) return
  await intentarUnirse({ codigo: codigo.value.trim() })
}

function guardarNombreAlternativo() {
  const nombre = nombreAlternativo.value.trim()
  if (nombre.length < 2 || nombre.length > 15) {
    errorNombre.value = 'El nombre debe tener entre 2 y 15 caracteres'
    return
  }

  user.guardarUsuari(nombre)
  errorNombre.value = ''
  errorPartida.value = 'Nombre actualizado. Vuelve a intentar unirte a la partida.'
  mostrarCambioNombre.value = false
}

const crear = () => router.push('/crear')

function cambiarNombre() {
  user.limpiarNom()
  router.push({ name: 'login' })
}
</script>

<template>
  <main class="rooms-screen">
    <FondoPueblo />
    <nav class="rooms-nav" aria-label="Navegación">
      <button class="rooms-back" type="button" @click="cambiarNombre">
        <span aria-hidden="true">←</span>
        <span>Cambiar nombre</span>
      </button>
    </nav>
    <p v-if="user.esTester" class="badge-tester" title="Solo ves y juegas partidas de testers">
      MODE TESTER
    </p>
    <section class="rooms-content" aria-labelledby="rooms-title">
      <header class="rooms-heading">
        <p class="rooms-eyebrow">PLAZA CENTRAL</p>
        <h1 id="rooms-title">Salas del pueblo</h1>
        <p class="rooms-intro">Elige una partida y que empiece la historia.</p>
      </header>

      <form class="join-form" @submit.prevent="unirse">
        <label for="room-code">¿Tienes un código?</label>
        <div class="join-controls">
          <input id="room-code" v-model="codigo" placeholder="Escribe el código" :disabled="uniendo" />
          <button class="button button-green" type="submit" :disabled="uniendo">Unirse</button>
        </div>
      </form>

      <p v-if="errorPartida" class="rooms-error" role="alert">
        {{ errorPartida }}
      </p>

      <form
        v-if="mostrarCambioNombre"
        class="name-change-form"
        @submit.prevent="guardarNombreAlternativo"
      >
        <label for="replacement-name">Prueba con otro nombre para esta partida</label>
        <div class="join-controls">
          <input
            id="replacement-name"
            v-model="nombreAlternativo"
            type="text"
            maxlength="15"
            autocomplete="nickname"
            :aria-invalid="Boolean(errorNombre)"
            :aria-describedby="errorNombre ? 'replacement-name-error' : undefined"
          />
          <button class="button button-green" type="submit">Guardar nombre</button>
        </div>
        <p v-if="errorNombre" id="replacement-name-error" class="name-error" role="alert">
          {{ errorNombre }}
        </p>
        <p class="name-change-help">
          Después, vuelve a seleccionar la sala o pulsa «Unirse» con el código.
        </p>
      </form>

      <h2 class="section-heading">
        Partidas públicas
        <span class="room-count">{{ partidasPublicas.length }}</span>
      </h2>

      <p v-if="partidasPublicas.length === 0" class="empty-state">
        No hay partidas públicas disponibles
      </p>

      <ul v-else class="room-list">
        <li v-for="p in partidasPublicas" :key="p.id">
          <button
            class="room-entry"
            :class="{ 'room-entry-in-progress': p.empezada }"
            type="button"
            :disabled="uniendo || p.empezada || contarJugadores(p) >= p.max"
            @click="entrar(p.id)"
          >
            <span
              class="room-entry-content"
              :class="{ 'room-entry-content-blurred': p.empezada }"
            >
              <span class="room-info">
                <span class="room-name">{{ p.titulo }}</span>
                <span v-if="nombresJugadores(p)" class="room-players">
                  {{ nombresJugadores(p) }}
                </span>
                <span v-else class="room-players">Esperando jugadores</span>
              </span>
              <span class="room-capacity">
                {{ contarJugadores(p) }} / {{ p.max }}
                <span class="room-capacity-label">jugadores</span>
              </span>
            </span>
            <span v-if="p.empezada" class="room-status">EN JUEGO</span>
          </button>
        </li>
      </ul>

      <footer class="rooms-footer">
        <p>¿No encuentras tu partida?</p>
        <button class="button button-red" type="button" @click="crear">
          Crear una sala
        </button>
      </footer>
    </section>
  </main>
</template>

<style scoped>
.rooms-screen {
  position: fixed;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  overflow-y: auto;
  padding: 24px;
  color: #f7f5ec;
  isolation: isolate;
}

.rooms-screen::before {
  position: fixed;
  z-index: -1;
  inset: 0;
  background: rgba(27, 33, 59, 0.32);
  content: '';
}

.rooms-nav {
  position: absolute;
  z-index: 1;
  top: 24px;
  left: 24px;
}

.rooms-back {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  color: #d6aa69;
  cursor: pointer;
  font: inherit;
  font-family: 'Pixelify Sans', 'Courier New', monospace;
  font-size: 15px;
  font-weight: 600;
  text-shadow: 1px 2px #1b213b;
  transition: color 120ms ease, transform 120ms ease;
}

.rooms-back:hover {
  color: #f7f5ec;
  transform: translateX(-3px);
}

.rooms-back:active {
  transform: translateX(-1px);
}

.rooms-back:focus-visible {
  outline: 3px solid #d6aa69;
  outline-offset: 3px;
}

/* Aviso de que estás en modo tester (solo se ve si has entrado como tester) */
.badge-tester {
  position: absolute;
  z-index: 1;
  top: 28px;
  right: 24px;
  margin: 0;
  padding: 6px 10px;
  border: 3px solid #1b213b;
  background: #bf2a23;
  box-shadow: 0 3px 0 #1b213b;
  color: #f7f5ec;
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
  letter-spacing: 1px;
}

.rooms-content {
  position: relative;
  z-index: 0;
  width: min(100%, 760px);
  color: #f7f5ec;
  font-family: 'Pixelify Sans', 'Courier New', monospace;
}

.rooms-heading {
  margin-bottom: 24px;
  text-align: center;
  text-shadow: 2px 2px 2px #1b213b;
}

.rooms-eyebrow {
  color: #d6aa69;
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
}

.rooms-heading h1 {
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: clamp(18px, 4vw, 26px);
}

.rooms-intro {
  font-size: 18px;
}

.join-form {
  max-width: 720px;
  margin: 0 auto;
}

.rooms-error {
  max-width: 720px;
  margin: 16px auto;
  padding: 10px 12px;
  border: 3px solid #bf2a23;
  background: #f7f5ec;
  color: #76251e;
  text-align: center;
  text-shadow: none;
}

.name-change-form {
  max-width: 720px;
  margin: 12px auto;
  padding: 14px;
  border: 3px solid #d6aa69;
  background: rgba(27, 33, 59, 0.88);
}

.name-change-form label {
  display: block;
  margin-bottom: 8px;
}

.name-change-form .join-controls input {
  min-width: 0;
  flex: 1;
  padding: 10px 12px;
  border: 2px solid #1b213b;
  background: #f7f5ec;
  color: #1b213b;
  font: inherit;
}

.name-change-help,
.name-error {
  margin: 8px 0 0;
  font-size: 14px;
}

.name-error {
  color: #ffd2cc;
}

.join-form label {
  display: block;
  margin-bottom: 8px;
  text-shadow: 1px 2px #1b213b;
}

.join-controls {
  display: flex;
  gap: 10px;
}

.join-controls input {
  min-width: 0;
  flex: 1;
  padding: 10px 12px;
  border: 2px solid #1b213b;
  background: #f7f5ec;
  color: #1b213b;
  font: inherit;
}

.button {
  padding: 9px 18px;
  border: 3px solid #1b213b;
  box-shadow: 0 4px 0 #1b213b;
  color: #f7f5ec;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
}

.button:hover:not(:disabled) {
  filter: brightness(1.1);
  transform: translateY(-2px);
  box-shadow: 0 6px 0 #1b213b;
}

.button:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 2px 0 #1b213b;
}

.button:focus-visible {
  outline: 3px solid #d6aa69;
  outline-offset: 3px;
}

.button:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.button-green {
  background: #4c8237;
}

.button-red {
  min-width: 190px;
  background: #bf2a23;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 28px 0 12px;
  text-shadow: 1px 2px #1b213b;
}

.room-count {
  padding: 2px 8px;
  border: 2px solid #8a5028;
  background: #f7f5ec;
  color: #1b213b;
  text-shadow: none;
}

.empty-state {
  padding: 14px;
  border: 1px dashed #d6aa69;
  text-align: center;
  text-shadow: 1px 2px #1b213b;
}

.room-list {
  display: grid;
  gap: 10px;
  padding: 0;
  list-style: none;
}

.room-entry {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  border: 6px solid #8a5028;
  outline: 2px solid #1b213b;
  background: #e8dcc1;
  box-shadow: inset 0 0 0 3px #ead9b5, inset 0 0 0 5px #d6aa69, 0 5px 0 #1b213b;
  color: #1b213b;
  cursor: pointer;
  font: inherit;
  text-align: left;
  transition: background-color 120ms ease, transform 120ms ease;
}

.room-entry:not(:disabled):hover {
  transform: translateY(-2px);
  background: #f0e5cc;
}

.room-entry:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.room-entry-in-progress:disabled {
  opacity: 1;
}

.room-entry-content {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.room-entry-content-blurred {
  filter: blur(1.2px);
  opacity: 0.65;
}

.room-status {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #bf2a23;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.room-info {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.room-name,
.room-players {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-name {
  font-size: 18px;
  font-weight: 600;
}

.room-players,
.room-capacity-label {
  color: #66523e;
  font-size: 14px;
}

.room-capacity {
  flex: 0 0 auto;
  color: #4c8237;
  font-size: 18px;
  font-weight: 600;
  text-align: right;
}

.room-capacity-label {
  display: block;
  font-size: 13px;
  font-weight: 400;
}

.rooms-footer {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin-top: 24px;
  text-align: center;
  text-shadow: 1px 2px #1b213b;
}

@media (max-width: 520px) {
  .rooms-nav {
    top: 12px;
    left: 12px;
  }

  .badge-tester {
    top: 16px;
    right: 12px;
  }

  .join-controls {
    flex-direction: column;
  }

  .join-controls .button {
    width: 100%;
  }

  .room-entry {
    gap: 8px;
    padding: 10px;
  }

  .room-entry-content {
    gap: 8px;
  }

  .room-status {
    font-size: 12px;
  }

  .room-name {
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .button,
  .rooms-back {
    transition: none;
  }
}
</style>