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
  <div>
    <h1>Crear partida</h1>

    <form @submit.prevent="crearPartida">
      <div>
        <label for="titulo-partida">Título de la partida</label>
        <input id="titulo-partida" v-model="titulo" type="text" placeholder="Partida de Juan" />
      </div>

      <div>
        <label for="max-personas">Máximo de personas:</label>
        <select id="max-personas" v-model.number="maxPersonas">
          <option v-for="tamano in tamanosPartida" :key="tamano" :value="tamano">
            {{ tamano }} jugadores
          </option>
        </select>
      </div>

      <div>
        <label for="tipo-partida">Tipo:</label>
        <select id="tipo-partida" v-model="tipo">
          <option value="publica">Pública</option>
          <option value="privada">Privada</option>
        </select>
      </div>

      <div v-if="tipo === 'privada'">
        <p>Código de la partida: <strong>{{ codigo }}</strong></p>
      </div>

      <button type="submit">Crear partida</button>
    </form>
  </div>
</template>