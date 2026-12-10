<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { restriccionDispositivo, soportaSalidaAudio, useMediaStore } from '@/stores/media'

const media = useMediaStore()

const abierto = ref(false)
const microfonos = ref([])
const altavoces = ref([])
const camaras = ref([])
const nivelMicro = ref(0)
const errorPrevia = ref('')
const probandoSalida = ref(false)
const video = ref(null)

let streamPrevia = null
let contextoAudio = null
let animacion = 0
let peticionPrevia = 0

function nombreDispositivo(dispositivo, indice, tipo) {
  return dispositivo.label || `${tipo} ${indice + 1}`
}

async function cargarDispositivos() {
  if (!navigator.mediaDevices?.enumerateDevices) return
  const dispositivos = await navigator.mediaDevices.enumerateDevices()
  // 'default' / 'communications' son alias de Chrome: ya los cubre la opción «Predeterminado»
  const filtrar = (tipo) => dispositivos.filter(
    (d) => d.kind === tipo && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications',
  )
  microfonos.value = filtrar('audioinput')
  altavoces.value = filtrar('audiooutput')
  camaras.value = filtrar('videoinput')

  // Si el dispositivo guardado ya no existe, volver al predeterminado
  const existe = (lista, id) => !id || lista.some((d) => d.deviceId === id)
  if (!existe(microfonos.value, media.microfonoId)) media.microfonoId = ''
  if (!existe(altavoces.value, media.altavozId)) media.altavozId = ''
  if (!existe(camaras.value, media.camaraId)) media.camaraId = ''
}

function pararPrevia() {
  cancelAnimationFrame(animacion)
  animacion = 0
  streamPrevia?.getTracks().forEach((pista) => pista.stop())
  streamPrevia = null
  if (video.value) video.value.srcObject = null
  void contextoAudio?.close()
  contextoAudio = null
  nivelMicro.value = 0
}

function medirMicro(stream) {
  if (!stream.getAudioTracks().length) return
  contextoAudio = new AudioContext()
  const analizador = contextoAudio.createAnalyser()
  analizador.fftSize = 512
  contextoAudio.createMediaStreamSource(stream).connect(analizador)
  const datos = new Uint8Array(analizador.fftSize)

  const actualizar = () => {
    analizador.getByteTimeDomainData(datos)
    let pico = 0
    for (const valor of datos) pico = Math.max(pico, Math.abs(valor - 128))
    nivelMicro.value = Math.min(1, pico / 64)
    animacion = requestAnimationFrame(actualizar)
  }
  actualizar()
}

async function iniciarPrevia() {
  const peticion = ++peticionPrevia
  pararPrevia()
  errorPrevia.value = ''
  if (!navigator.mediaDevices?.getUserMedia) {
    errorPrevia.value = 'Los dispositivos requieren HTTPS o acceder desde localhost.'
    return
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: restriccionDispositivo(media.microfonoId),
      video: restriccionDispositivo(media.camaraId),
    })
    if (peticion !== peticionPrevia || !abierto.value) {
      stream.getTracks().forEach((pista) => pista.stop())
      return
    }
    streamPrevia = stream
    media.guardarEstat('concedit')
    if (video.value) video.value.srcObject = stream
    medirMicro(stream)
    // Tras conceder permiso ya hay etiquetas con el nombre de cada dispositivo
    await cargarDispositivos()
  } catch (error) {
    if (peticion !== peticionPrevia) return
    errorPrevia.value = error?.name === 'NotAllowedError'
      ? 'No se ha concedido permiso para usar la cámara o el micrófono.'
      : 'No se ha podido abrir el dispositivo seleccionado. Puede que lo esté usando otra aplicación.'
  }
}

async function probarSalida() {
  probandoSalida.value = true
  const contexto = new AudioContext()
  const destino = contexto.createMediaStreamDestination()
  const oscilador = contexto.createOscillator()
  const ganancia = contexto.createGain()
  oscilador.frequency.value = 440
  ganancia.gain.setValueAtTime(0.2, contexto.currentTime)
  ganancia.gain.exponentialRampToValueAtTime(0.001, contexto.currentTime + 0.8)
  oscilador.connect(ganancia).connect(destino)

  const audio = new Audio()
  audio.srcObject = destino.stream
  try {
    if (media.altavozId && soportaSalidaAudio) await audio.setSinkId(media.altavozId)
    await audio.play()
    oscilador.start()
    oscilador.stop(contexto.currentTime + 0.8)
    await new Promise((resolve) => { oscilador.onended = resolve })
  } catch {
    errorPrevia.value = 'No se ha podido reproducir el sonido en el dispositivo de salida.'
  } finally {
    audio.pause()
    audio.srcObject = null
    void contexto.close()
    probandoSalida.value = false
  }
}

watch(abierto, (valor) => {
  if (valor) void iniciarPrevia()
  else {
    peticionPrevia++
    pararPrevia()
  }
})
watch(() => [media.microfonoId, media.camaraId], () => {
  if (abierto.value) void iniciarPrevia()
})

onMounted(() => {
  void cargarDispositivos()
  navigator.mediaDevices?.addEventListener?.('devicechange', cargarDispositivos)
})

onBeforeUnmount(() => {
  peticionPrevia++
  pararPrevia()
  navigator.mediaDevices?.removeEventListener?.('devicechange', cargarDispositivos)
})
</script>

<template>
  <section class="dispositivos">
    <button class="dispositivos-toggle" type="button" :aria-expanded="abierto" @click="abierto = !abierto">
      {{ abierto ? '▾' : '▸' }} Configurar audio y cámara
    </button>

    <div v-if="abierto" class="dispositivos-panel">
      <div class="dispositivos-campos">
        <label class="campo">
          <span>Micrófono</span>
          <select v-model="media.microfonoId">
            <option value="">Predeterminado del sistema</option>
            <option v-for="(d, i) in microfonos" :key="d.deviceId" :value="d.deviceId">
              {{ nombreDispositivo(d, i, 'Micrófono') }}
            </option>
          </select>
          <span class="medidor" aria-hidden="true">
            <span class="medidor-nivel" :style="{ width: `${Math.round(nivelMicro * 100)}%` }" />
          </span>
        </label>

        <div class="campo">
          <label for="dispositivo-salida">Salida de audio</label>
          <select id="dispositivo-salida" v-model="media.altavozId" :disabled="!soportaSalidaAudio">
            <option value="">Predeterminado del sistema</option>
            <option v-for="(d, i) in altavoces" :key="d.deviceId" :value="d.deviceId">
              {{ nombreDispositivo(d, i, 'Altavoz') }}
            </option>
          </select>
          <small v-if="!soportaSalidaAudio" class="nota">
            Tu navegador no permite elegir la salida de audio.
          </small>
          <button class="probar" type="button" :disabled="probandoSalida" @click="probarSalida">
            {{ probandoSalida ? 'Sonando…' : 'Probar sonido' }}
          </button>
        </div>

        <label class="campo">
          <span>Cámara</span>
          <select v-model="media.camaraId">
            <option value="">Predeterminada del sistema</option>
            <option v-for="(d, i) in camaras" :key="d.deviceId" :value="d.deviceId">
              {{ nombreDispositivo(d, i, 'Cámara') }}
            </option>
          </select>
        </label>
      </div>

      <div class="previa">
        <video ref="video" autoplay muted playsinline />
      </div>

      <p v-if="errorPrevia" class="dispositivos-error" role="alert">{{ errorPrevia }}</p>
    </div>
  </section>
</template>

<style scoped>
.dispositivos {
  margin: 16px 0;
}

.dispositivos-toggle,
.probar {
  padding: 8px 14px;
  border: 3px solid #1b213b;
  background: #8a5028;
  box-shadow: 0 3px 0 #1b213b;
  color: #f7f5ec;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.probar {
  justify-self: start;
  padding: 4px 10px;
  background: #4c8237;
}

.dispositivos-toggle:focus-visible,
.probar:focus-visible,
select:focus-visible {
  outline: 3px solid #d6aa69;
  outline-offset: 3px;
}

.probar:disabled,
select:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.dispositivos-panel {
  display: grid;
  grid-template-columns: 1fr minmax(180px, 260px);
  gap: 16px;
  margin-top: 12px;
  padding: 14px;
  border: 4px solid #8a5028;
  outline: 1px solid #1b213b;
  background: #e8dcc1;
  box-shadow: inset 0 0 0 3px #ead9b5, 0 3px 0 #1b213b;
  color: #1b213b;
}

.dispositivos-campos {
  display: grid;
  gap: 12px;
}

.campo {
  display: grid;
  gap: 4px;
  font-weight: 600;
}

select {
  min-width: 0;
  padding: 6px;
  border: 2px solid #8a5028;
  background: #f7f5ec;
  color: #1b213b;
  font: inherit;
  font-weight: 400;
}

.medidor {
  display: block;
  height: 8px;
  border: 2px solid #1b213b;
  background: #f7f5ec;
}

.medidor-nivel {
  display: block;
  height: 100%;
  background: #4c8237;
  transition: width 60ms linear;
}

.nota {
  color: #66523e;
  font-size: 12px;
  font-weight: 400;
}

.previa {
  align-self: start;
  aspect-ratio: 4 / 3;
  border: 3px solid #1b213b;
  background: #1b213b;
}

.previa video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.dispositivos-error {
  grid-column: 1 / -1;
  padding: 8px 12px;
  border: 3px solid #bf2a23;
  background: #f0e5cc;
  color: #76251e;
}

@media (max-width: 620px) {
  .dispositivos-panel {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .medidor-nivel {
    transition: none;
  }
}
</style>
