<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()

const maxPersonas = ref(8)
const tamanosPartida = [6, 8]
const tipo = ref('publica')
const codigo = String(Math.floor(1000 + Math.random() * 9000))
const titulo = ref('')

async function crearPartida() {
  if (!titulo.value.trim()) return alert('Pon un título a la partida')
  if (!tamanosPartida.includes(Number(maxPersonas.value))) {
    return alert('Las partidas deben ser de 6 u 8 jugadores')
  }

  const respuesta = await store.crear(
    { titulo: titulo.value.trim(), max: Number(maxPersonas.value), tipo: tipo.value, codigo },
    user.nom
  )
  if (respuesta.error) return alert(respuesta.error)

  router.push('/lobby')
}
</script>

<template>
  <main class="create-screen">
    <div class="create-backdrop" aria-hidden="true"></div>
    <section class="create-panel" aria-labelledby="create-title">
      <header class="create-heading">
        <p class="create-eyebrow">PLAZA CENTRAL</p>
        <h1 id="create-title">Crear una sala</h1>
        <p>Prepara la partida y reúne a tus vecinos.</p>
      </header>

      <form class="create-form" @submit.prevent="crearPartida">
        <div class="create-field">
          <label for="titulo-partida">Título de la partida</label>
          <input id="titulo-partida" v-model="titulo" type="text" placeholder="Partida de Juan" />
        </div>

        <div class="create-field">
          <label for="max-personas">Máximo de personas:</label>
          <select id="max-personas" v-model.number="maxPersonas">
            <option v-for="tamano in tamanosPartida" :key="tamano" :value="tamano">
              {{ tamano }} jugadores
            </option>
          </select>
        </div>

        <div class="create-field">
          <label for="tipo-partida">Tipo:</label>
          <select id="tipo-partida" v-model="tipo">
            <option value="publica">Pública</option>
            <option value="privada">Privada</option>
          </select>
        </div>

        <div v-if="tipo === 'privada'" class="create-code">
          <p>Código de la partida: <strong>{{ codigo }}</strong></p>
        </div>

        <button class="create-submit" type="submit">Crear partida</button>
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

.create-backdrop {
  position: fixed;
  z-index: -2;
  inset: -12px;
  background: url('/assets/pueblo/fondo-salas.png') center / cover;
  filter: blur(2px) brightness(0.72) saturate(0.78);
  transform: scale(1.025);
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
</style>