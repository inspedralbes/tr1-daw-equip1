<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { socket, reconectarConToken } from '@/socket'
import FondoPueblo from '@/components/FondoPueblo.vue';

const store = useUserStore()
const router = useRouter()

const nom = ref('')

const error = ref('')

// Formulario de tester
const modoTester = ref(false)
const usuario = ref('')
const contrasena = ref('')
const comprobando = ref(false)

function canviarMode() {
  modoTester.value = !modoTester.value
  contrasena.value = ''
  error.value = ''
}

function entrar() {
  if (modoTester.value) return entrarTester()

  const nomNet = nom.value.trim()
  if (nomNet.length < 2 || nomNet.length > 15) {
    error.value = 'El nom ha de tenir entre 2 i 15 caràcters'
    return
  }

  error.value = ''
  // Si antes era tester, deja de serlo: se borra el token y el socket vuelve a ser normal.
  // Se mira el token del socket (no solo el del store) porque "Cambiar nombre" borra el
  // del store, pero el socket sigue conectado como tester hasta que se reconecta.
  if (store.esTester || socket.auth?.token) {
    store.limpiarNom()
    reconectarConToken('')
  }
  store.guardarUsuari(nomNet)
  router.push('/salas')
}

function entrarTester() {
  const usuariNet = usuario.value.trim()
  if (usuariNet.length < 2 || usuariNet.length > 15 || !contrasena.value) {
    error.value = 'Introdueix un usuari (2-15 caràcters) i la contrasenya'
    return
  }

  error.value = ''
  comprobando.value = true
  // El servidor comprueba usuario y contraseña. Si tarda más de 5 s, damos error.
  socket.timeout(5000).emit(
    'auth:tester',
    { usuario: usuariNet, contrasena: contrasena.value },
    (err, res) => {
      comprobando.value = false
      if (err) {
        error.value = "No s'ha pogut connectar amb el servidor"
        return
      }
      if (!res?.token) {
        error.value = res?.error || 'Usuari o contrasenya incorrectes'
        return
      }

      contrasena.value = ''
      store.guardarTester(usuariNet, res.token)
      reconectarConToken(res.token)
      router.push('/salas')
    },
  )
}
</script>

<template>
  <main class="login-screen">
    <FondoPueblo />
    <nav class="login-nav" aria-label="Navegació">
      <button class="login-back" type="button" @click="router.push({ name: 'inicio' })">
        <span aria-hidden="true">←</span>
        <span>Tornar a l'inici</span>
      </button>
    </nav>
    <section class="login-panel" aria-labelledby="login-title">
      <header class="login-heading">
        <p class="login-eyebrow">PLAÇA CENTRAL</p>
        <h1 id="login-title">Benvinguts al poble</h1>
        <p class="login-intro">
          {{ modoTester ? 'Entra amb el teu compte de tester' : 'Tria un nom i entra a la partida' }}
        </p>
      </header>

      <form class="login-form" @submit.prevent="entrar">
        <template v-if="!modoTester">
          <label class="visually-hidden" for="player-name">Introdueix el teu nom</label>
          <input id="player-name" v-model="nom" type="text" name="name" placeholder="Introdueix el teu nom"
            autocomplete="nickname" maxlength="15" :aria-invalid="Boolean(error)"
            :aria-describedby="error ? 'login-error' : undefined" />
        </template>

        <template v-else>
          <label class="visually-hidden" for="tester-user">Usuari tester</label>
          <input id="tester-user" v-model="usuario" type="text" name="username" placeholder="Usuari tester"
            autocomplete="username" maxlength="15" :aria-invalid="Boolean(error)"
            :aria-describedby="error ? 'login-error' : undefined" />

          <label class="visually-hidden" for="tester-password">Contrasenya</label>
          <input id="tester-password" v-model="contrasena" type="password" name="password"
            class="login-password" placeholder="Contrasenya" autocomplete="current-password"
            :aria-invalid="Boolean(error)" :aria-describedby="error ? 'login-error' : undefined" />
        </template>

        <p v-if="error" id="login-error" class="login-error" role="alert">
          {{ error }}
        </p>

        <button class="login-submit" type="submit" :disabled="comprobando">
          {{ comprobando ? 'Comprovant...' : 'Entrar' }}
        </button>

        <button class="login-tester" type="button" @click="canviarMode">
          {{ modoTester ? 'Tornar a jugador normal' : 'Entrar com a tester' }}
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.login-screen {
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
  color: var(--ink);
  font-family: 'Pixelify Sans', 'Courier New', monospace;
  isolation: isolate;
}

.login-screen::before {
  position: fixed;
  z-index: -1;
  inset: 0;
  background: rgba(27, 33, 59, 0.32);
  content: '';
}

/* Botón para volver a la pantalla inicial (igual que el de Salas) */
.login-nav {
  position: absolute;
  z-index: 1;
  top: 24px;
  left: 24px;
}

.login-back {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  color: var(--sand);
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  text-shadow: 1px 2px var(--ink);
  transition: color 120ms ease, transform 120ms ease;
}

.login-back:hover {
  color: var(--cream);
  transform: translateX(-3px);
}

.login-back:active {
  transform: translateX(-1px);
}

.login-back:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 3px;
}

@media (max-width: 520px) {
  .login-nav {
    top: 12px;
    left: 12px;
  }
}

.login-panel {
  position: relative;
  box-sizing: border-box;
  width: min(100%, 700px);
  padding: 46px 52px 42px;
  border: 10px solid var(--wood);
  outline: 2px solid var(--ink);
  background: var(--cream);
  box-shadow:
    inset 0 0 0 4px #ead9b5,
    inset 0 0 0 7px var(--sand),
    0 7px 0 var(--ink),
    0 18px 42px rgba(27, 33, 59, 0.4);
}

.login-panel::before {
  position: absolute;
  inset: -2px;
  pointer-events: none;
  background:
    linear-gradient(var(--sand), var(--sand)) left top / 24px 8px no-repeat,
    linear-gradient(var(--sand), var(--sand)) left top / 8px 24px no-repeat,
    linear-gradient(var(--sand), var(--sand)) right top / 24px 8px no-repeat,
    linear-gradient(var(--sand), var(--sand)) right top / 8px 24px no-repeat,
    linear-gradient(var(--sand), var(--sand)) left bottom / 24px 8px no-repeat,
    linear-gradient(var(--sand), var(--sand)) left bottom / 8px 24px no-repeat,
    linear-gradient(var(--sand), var(--sand)) right bottom / 24px 8px no-repeat,
    linear-gradient(var(--sand), var(--sand)) right bottom / 8px 24px no-repeat;
  content: '';
}

.login-panel::after {
  position: absolute;
  inset: 14px;
  border: 1px solid rgba(138, 80, 40, 0.28);
  pointer-events: none;
  content: '';
}

.login-heading {
  margin-bottom: 30px;
  text-align: center;
}

.login-eyebrow {
  margin-bottom: 14px;
  color: var(--forest);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
}

.login-heading h1 {
  color: var(--ink);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 30px;
  line-height: 1.5;
  text-shadow: 2px 2px 0 var(--sand);
}

.login-intro {
  margin-top: 10px;
  color: #66523e;
  font-size: 18px;
}

.login-form {
  display: grid;
  justify-items: center;
  gap: 18px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.login-form input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  height: 58px;
  margin: 0;
  padding: 0 54px 0 14px;
  border: 3px solid var(--ink);
  border-radius: 0;
  background: #e8dcc1 url('/assets/pueblo/ui/iconos/aldeano.png') no-repeat right 14px center / 28px 28px;
  box-shadow: inset 0 0 0 2px #ead9b5;
  color: var(--ink);
  font: inherit;
  font-size: 18px;
  image-rendering: pixelated;
  line-height: 1.2;
}

.login-form input::placeholder {
  color: #756a5b;
  opacity: 1;
}

.login-form input:focus-visible {
  outline: 3px solid var(--forest);
  outline-offset: 3px;
}

.login-error {
  width: 100%;
  padding: 10px 12px;
  border: 3px solid var(--brick);
  background: #f0e5cc;
  color: #76251e;
  font-size: 16px;
  line-height: 1.35;
  text-align: center;
}

.login-submit {
  min-width: 230px;
  margin-top: 6px;
  padding: 12px 30px;
  border: 4px solid var(--ink);
  background: var(--brick);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 5px 0 var(--ink);
  color: var(--cream);
  cursor: pointer;
  font: inherit;
  font-size: 24px;
  font-weight: 600;
  transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
}

.login-submit:hover {
  filter: brightness(1.1);
  transform: translateY(-2px);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 7px 0 var(--ink);
}

.login-submit:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 2px 0 var(--ink);
}

.login-submit:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 4px;
}

.login-submit:disabled {
  cursor: wait;
  filter: grayscale(0.4);
  transform: none;
}

/* La contraseña no lleva el icono del aldeano */
.login-form .login-password {
  padding-right: 14px;
  background-image: none;
}

/* Enlace discreto para cambiar entre jugador normal y tester */
.login-tester {
  padding: 4px 8px;
  border: 0;
  background: none;
  color: var(--wood);
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.login-tester:hover {
  color: var(--ink);
}

.login-tester:focus-visible {
  outline: 3px solid var(--forest);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .login-submit,
  .login-back {
    transition: none;
  }
}
</style>
