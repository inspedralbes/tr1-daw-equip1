<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import CameraPreview from '@/components/CameraPreview.vue'

const store = useUserStore()
const router = useRouter()

const nom = ref('')

const colorsAvatar = [
  '#c0392b', '#d35400', '#b7791f', '#1e8449',
  '#117a8b', '#1f618d', '#6c3483', '#a93f76'
]

const error = ref('')

function entrar() {
  const nomNet = nom.value.trim()
  if (nomNet.length < 2 || nomNet.length > 15) {
    error.value = 'El nom ha de tenir entre 2 i 15 caràcters'
    return
  }

  error.value = ''
  const avatarAleatori = colorsAvatar[Math.floor(Math.random() * colorsAvatar.length)]
  store.guardarUsuari(nomNet, avatarAleatori)
  router.push('/salas')
}
</script>

<template>
  <div>
    <h1>Benvingut al poble</h1>

    <input v-model="nom" placeholder="Introdueix el teu nom" />

    <p v-if="error">{{ error }}</p>

    <CameraPreview />

    <button @click="entrar">Entrar</button>
  </div>
</template>