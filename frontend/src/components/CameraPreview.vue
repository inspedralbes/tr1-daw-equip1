<script setup>
import { ref } from 'vue'

const video = ref(null)

async function activar() {
  // El navegador mostra el missatge de permís de càmera i micròfon
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  video.value.srcObject = stream
}
</script>

<template>
  <div>
    <h2>Càmera i micròfon</h2>
    <video ref="video" autoplay muted playsinline width="240"></video>
    <button type="button" @click="activar">Activar càmera i micròfon</button>
  </div>
</template>