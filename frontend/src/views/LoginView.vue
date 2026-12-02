<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import CameraPreview from '@/components/CameraPreview.vue'

const store = useUserStore()
const router = useRouter()

const nom = ref('')
const avatarTriat = ref('')

const avatars = [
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

  if (!avatarTriat.value) {
    error.value = 'Tria un avatar'
    return
  }

  error.value = ''
  store.guardarUsuari(nomNet, avatarTriat.value)
  router.push('/salas')
}
</script>

<template>
  <div>
    <h1>Benvingut al poble</h1>

    <input v-model="nom" placeholder="Introdueix el teu nom" />

    <div>
    
  <button
    v-for="color in avatars"
    :key="color"
    type="button"
    :aria-label="'Avatar ' + color"
    :style="{
      background: color,
      border: color === avatarTriat ? '3px solid black' : '1px solid gray',
      width: '40px',
      height: '40px'
    }"
    @click="avatarTriat = color"
  ></button>

</div>

    <p v-if="error">{{ error }}</p>

    <CameraPreview />

    <button @click="entrar">Entrar</button>
  </div>
</template>