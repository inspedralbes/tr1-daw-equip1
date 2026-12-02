<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useMediaStore } from '@/stores/media'

const store = useUserStore()
const media = useMediaStore()
const router = useRouter()

const nom = ref('')

const colorsAvatar = [
  '#c0392b', '#d35400', '#b7791f', '#1e8449',
  '#117a8b', '#1f618d', '#6c3483', '#a93f76'
]

const error = ref('')

async function activarDispositius() {
  try {
    const nouStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    nouStream.getTracks().forEach((pista) => pista.stop())
    media.guardarEstat('concedit')
  } catch (error) {
    media.guardarEstat('denegat')
  }
}

onMounted(activarDispositius)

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

    <form @submit.prevent="entrar">
      <input v-model="nom" placeholder="Introdueix el teu nom" />

    <p v-if="error">{{ error }}</p>

    <p v-if="media.estat === 'denegat'" role="alert">
      No s'ha pogut accedir a la càmera ni al micròfon. Podràs entrar igualment sense vídeo.
    </p>

      <button type="submit">Entrar</button>
    </form>
  </div>
</template>