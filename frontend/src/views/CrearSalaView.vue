<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()

const maxPersonas = ref(8)
const tipo = ref('publica')
const codigo = String(Math.floor(1000 + Math.random() * 9000))
const titulo = ref('')

async function crearPartida() {
  if (!titulo.value.trim()) return alert('Pon un título a la partida')
  if (maxPersonas.value < 6 || maxPersonas.value > 8) {
    return alert('El número de personas debe estar entre 6 y 8')
  }

  await store.crear(
    { titulo: titulo.value.trim(), max: maxPersonas.value, tipo: tipo.value, codigo },
    user.nom
  )

  router.push('/lobby')
}
</script>

<template>
  <div>
    <h1>Crear partida</h1>

    <div>
      <label>Título de la partida</label>
      <input v-model="titulo" type="text" placeholder="Partida de Juan" />
    </div>

    <div>
      <label>Máximo de personas:</label>
      <input v-model="maxPersonas" type="number" min="6" max="8" />
    </div>

    <div>
      <label>Tipo:</label>
      <select v-model="tipo">
        <option value="publica">Pública</option>
        <option value="privada">Privada</option>
      </select>
    </div>

    <div v-if="tipo === 'privada'">
      <p>Código de la partida: <strong>{{ codigo }}</strong></p>
    </div>


  <div>
    <button @click="crearPartida">Crear partida</button>
  </div>
  </div>


</template>