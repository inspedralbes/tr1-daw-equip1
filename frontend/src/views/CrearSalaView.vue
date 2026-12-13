<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'
import FondoPueblo from '@/components/FondoPueblo.vue';

const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()

const maxPersonas = ref(8)
const tamanosPartida = [6, 8]
const tipo = ref('publica')
const codigo = String(Math.floor(1000 + Math.random() * 9000))
const titulo = ref('')
const errorCrear = ref('') // mensaje de error debajo del formulario ('' = no se ve)

const volverASalas = () => router.push('/salas')

async function crearPartida() {
  errorCrear.value = ''
  if (!titulo.value.trim()) {
    errorCrear.value = 'Posa un títol a la partida'
    return
  }
  if (!tamanosPartida.includes(Number(maxPersonas.value))) {
    errorCrear.value = 'Les partides han de tenir 6 o 8 jugadors'
    return
  }

  const respuesta = await store.crear(
    { titulo: titulo.value.trim(), max: Number(maxPersonas.value), tipo: tipo.value, codigo },
    user.nom
  )
  if (respuesta.error) {
    errorCrear.value = respuesta.error
    return
  }

  router.push('/lobby')
}
</script>

<template>
  <main class="create-screen">
    <FondoPueblo />
    <section class="create-panel" aria-labelledby="create-title">
      <nav class="create-nav" aria-label="Navegació de partides">
        <button class="create-back" type="button" @click="volverASalas">
          <span aria-hidden="true">←</span>
          <span>Torna a les partides</span>
        </button>
      </nav>

      <header class="create-heading">
        <p class="create-eyebrow">PLAÇA CENTRAL</p>
        <h1 id="create-title">Crea una partida</h1>
        <p>Prepara la partida i reuneix els teus veïns.</p>
      </header>

      <form class="create-form" @submit.prevent="crearPartida">
        <div class="create-field">
          <label for="titulo-partida">Títol de la partida</label>
          <input id="titulo-partida" v-model="titulo" type="text" placeholder="Partida de la Laia"
            :aria-invalid="Boolean(errorCrear)" :aria-describedby="errorCrear ? 'create-error' : undefined"
            @input="errorCrear = ''" />
        </div>

        <div class="create-field">
          <label for="max-personas">Nombre màxim de jugadors:</label>
          <select id="max-personas" v-model.number="maxPersonas">
            <option v-for="tamano in tamanosPartida" :key="tamano" :value="tamano">
              {{ tamano }} jugadors
            </option>
          </select>
        </div>

        <div class="create-field">
          <label for="tipo-partida">Tipus:</label>
          <select id="tipo-partida" v-model="tipo">
            <option value="publica">Pública</option>
            <option value="privada">Privada</option>
          </select>
        </div>

        <div v-if="tipo === 'privada'" class="create-code">
          <p>Codi de la partida: <strong>{{ codigo }}</strong></p>
        </div>

        <p v-if="errorCrear" id="create-error" class="create-error" role="alert">
          {{ errorCrear }}
        </p>

        <button class="create-submit" type="submit">Crea la partida</button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.create-screen {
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

.create-screen::before {
  position: fixed;
  z-index: -1;
  inset: 0;
  background: rgba(27, 33, 59, 0.32);
  content: '';
}

.create-panel {
  width: min(100%, 620px);
  padding: clamp(24px, 5vw, 42px);
  border: 8px solid var(--wood);
  outline: 2px solid var(--ink);
  background: var(--cream);
  box-shadow:
    inset 0 0 0 4px #ead9b5,
    inset 0 0 0 7px var(--sand),
    0 7px 0 var(--ink),
    0 18px 42px rgba(27, 33, 59, 0.4);
}

.create-heading {
  margin-bottom: 26px;
  text-align: center;
}

.create-eyebrow {
  color: var(--forest);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
}

.create-heading h1 {
  color: var(--ink);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: clamp(18px, 4vw, 26px);
  text-shadow: 2px 2px 0 var(--sand);
}

.create-heading>p:last-child {
  margin-top: 8px;
  color: #66523e;
  font-size: 17px;
}

.create-nav {
  margin-bottom: 12px;
}

.create-back {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  color: var(--forest);
  cursor: pointer;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  transition: color 120ms ease, transform 120ms ease;
}

.create-back:hover {
  color: var(--ink);
  transform: translateX(-3px);
}

.create-back:active {
  transform: translateX(-1px);
}

.create-form {
  display: grid;
  gap: 18px;
}

.create-field {
  display: grid;
  gap: 7px;
}

.create-field label {
  color: var(--ink);
  font-size: 17px;
  font-weight: 600;
}

.create-field input,
.create-field select {
  box-sizing: border-box;
  width: 100%;
  height: 56px;
  min-width: 0;
  margin: 0;
  padding: 0 12px;
  border: 2px solid var(--ink);
  border-radius: 0;
  background: #e8dcc1;
  color: var(--ink);
  font: inherit;
  font-size: 16px;
  line-height: 1.2;
}

.create-field input::placeholder {
  color: #756a5b;
}

.create-field input:focus-visible,
.create-field select:focus-visible,
.create-back:focus-visible,
.create-submit:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 3px;
}

.create-code {
  padding: 12px 14px;
  border: 2px solid var(--wood);
  background: #eee5d0;
  color: #66523e;
}

.create-code p {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.create-code strong {
  padding: 4px 10px;
  border: 2px solid var(--ink);
  background: var(--cream);
  box-shadow: 2px 2px 0 var(--wood);
  color: var(--ink);
  font-size: 20px;
  letter-spacing: 0.12em;
}

/* Mismo estilo que los errores del login (.login-error) y de las salas (.rooms-error) */
.create-error {
  padding: 10px 12px;
  border: 3px solid var(--brick);
  background: #f0e5cc;
  color: #76251e;
  font-size: 16px;
  line-height: 1.35;
  text-align: center;
}

.create-field input[aria-invalid='true'] {
  border-color: var(--brick);
}

.create-submit {
  justify-self: center;
  min-width: 210px;
  margin-top: 8px;
  padding: 11px 20px;
  border: 3px solid var(--ink);
  background: var(--brick);
  box-shadow: 0 4px 0 var(--ink);
  color: var(--cream);
  cursor: pointer;
  font: inherit;
  font-size: 19px;
  font-weight: 600;
  transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
}

.create-submit:hover {
  filter: brightness(1.1);
  transform: translateY(-2px);
  box-shadow: 0 6px 0 var(--ink);
}

.create-submit:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 var(--ink);
}

@media (max-width: 520px) {
  .create-screen {
    align-items: start;
    padding: 20px 14px;
  }

  .create-panel {
    padding: 24px 18px;
    border-width: 6px;
  }

  .create-code p {
    align-items: flex-start;
    flex-direction: column;
  }

  .create-submit {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .create-back,
  .create-submit {
    transition: none;
  }
}
</style>