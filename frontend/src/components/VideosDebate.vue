<!--
  Vídeos de los jugadores durante el debate y la votación.
  Recibe mi cámara y las de los demás y las pone en <video>.
-->
<script setup>
import { computed } from 'vue';

const props = defineProps({
  videoLocal: { type: Object, default: null },
  videosRemotos: { type: Object, default: () => ({}) },
  jugadores: { type: Object, default: () => ({}) },
});

// Pone el stream en el <video> cuando el elemento se crea
function ponerStream(elemento, stream) {
  if (elemento && elemento.srcObject !== stream) {
    elemento.srcObject = stream;
  }
}

// Los muertos no salen en la pantalla
function estaVivo(id) {
  return props.jugadores[id]?.muerto !== true;
}

const hayMuchasCamaras = computed(() => {
  const remotasVivas = Object.keys(props.videosRemotos).filter(estaVivo).length;
  return remotasVivas + (props.videoLocal ? 1 : 0) > 4;
});
</script>

<template>
  <div class="videos-debate" :class="{ 'muchas-camaras': hayMuchasCamaras }">
    <div v-if="videoLocal" class="video-caja">
      <video :ref="(el) => ponerStream(el, videoLocal)" autoplay muted playsinline></video>
      <span>Tú</span>
    </div>
    <template v-for="(stream, id) in videosRemotos" :key="id">
      <div v-if="estaVivo(id)" class="video-caja">
        <!-- muted: el sonido va por otro lado (useVoice); sin muted algunos navegadores no lo reproducen solo -->
        <video :ref="(el) => ponerStream(el, stream)" autoplay muted playsinline></video>
        <span>{{ jugadores[id]?.nom ?? 'Jugador' }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.videos-debate {
  position: fixed;
  top: 70px;
  right: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 20;
  /* Con muchas cámaras la caja ocupa todo el ancho: que los clics pasen a través
     (si no, tapa el desplegable de la votación aunque se vea por los huecos) */
  pointer-events: none;
}
.videos-debate.muchas-camaras {
  left: 10px;
  right: 10px;
  display: grid;
  grid-template-rows: repeat(4, auto);
  grid-auto-flow: column;
  grid-auto-columns: 160px;
  justify-content: space-between;
}
.video-caja {
  position: relative;
  width: 160px;
  background: #000;
  border-radius: 6px;
  overflow: hidden;
}
.video-caja video {
  width: 100%;
  display: block;
}
.video-caja span {
  position: absolute;
  left: 4px;
  bottom: 4px;
  color: #fff;
  font-size: 12px;
  background: rgba(0, 0, 0, 0.6);
  padding: 1px 5px;
  border-radius: 3px;
}
</style>