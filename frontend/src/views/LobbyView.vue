<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { socket } from '@/socket'

const router = useRouter()
const store = usePartidasStore()

const esAdmin = computed(() => store.salaActual?.admin === socket.id)
const irAPlaza = () => router.push('/plaza')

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

    <h2>Jugadores {{ store.salaActual.jugadores.length }}/{{ store.salaActual.max }}</h2>
    <ul>
      <li v-for="j in store.salaActual.jugadores" :key="j.id">
        {{ j.nom }} <span v-if="j.id === store.salaActual.admin">(anfitrión)</span>
      </li>
    </ul>

    <button v-if="esAdmin" @click="store.comenzar()">Comenzar</button>
    <button v-if="!esAdmin" @click="abandonar">Abandonar</button>
  </div>
</template>