<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { useMediaStore } from '@/stores/media'

const media = useMediaStore()
const video = ref(null)
let stream = null

async function activar() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    video.value.srcObject = stream
    media.guardarEstat('concedit')
  } catch (error) {
    // Permís denegat, no hi ha càmera o la pàgina no és segura (HTTPS)
    media.guardarEstat('denegat')
  }
}

function aturar() {
  if (stream) {
    stream.getTracks().forEach((pista) => pista.stop())
    stream = null
  }
}

// En sortir de la vista, apaguem la càmera i el micròfon
onBeforeUnmount(aturar)

</script>

<template>
  <div>
    <h2>Càmera i micròfon</h2>

    <video
      v-show="media.estat === 'concedit'"
      ref="video"
      autoplay
      muted
      playsinline
      width="240"
    ></video>

    <p v-if="media.estat === 'denegat'" role="alert">
      No s'ha pogut accedir a la càmera ni al micròfon. Podràs entrar igualment sense vídeo.
    </p>

    <button type="button" @click="activar">Activar càmera i micròfon</button>
  </div>
</template>