<!--
  Configuración de micrófono, altavoz y cámara (sala de espera).
  Mientras el panel está abierto muestra la vista previa de la cámara y el
  nivel del micrófono; al cerrarlo se liberan los dispositivos.
-->
<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { aplicarSalidaAudio, restriccionDispositivo, useMediaStore } from '@/stores/media'

const media = useMediaStore()

const abierto = ref(false)
const microfonos = ref([])
const altavoces = ref([])
const camaras = ref([])
const nivel = ref(0)
const errorMic = ref('')
const errorCam = ref('')
const probando = ref(false)
const video = ref(null)

const soportaSalida = typeof HTMLMediaElement !== 'undefined' &&
  'setSinkId' in HTMLMediaElement.prototype

let streamMic = null
let streamCam = null
let contexto = null
let analizador = null
let animacion = null

const nivelPorcentaje = computed(() => `${Math.round(nivel.value * 100)}%`)

function etiqueta(dispositivo, indice, tipo) {
  return dispositivo.label || `${tipo} ${indice + 1}`
}

async function listarDispositivos() {
  if (!navigator.mediaDevices?.enumerateDevices) return
  const lista = await navigator.mediaDevices.enumerateDevices()
  // 'default'/'communications' son alias de Chrome: los cubre la opción "Por defecto"
  const reales = (tipo) => lista.filter(
    (d) => d.kind === tipo && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'
  )
  microfonos.value = reales('audioinput')
  altavoces.value = reales('audiooutput')
  camaras.value = reales('videoinput')
}

function pararMic() {
  cancelAnimationFrame(animacion)
  animacion = null
  streamMic?.getTracks().forEach((p) => p.stop())
  streamMic = null
  analizador = null
  nivel.value = 0
}

function pararCam() {
  streamCam?.getTracks().forEach((p) => p.stop())
  streamCam = null
  if (video.value) video.value.srcObject = null
}

function medirNivel() {
  if (!analizador) return
  const datos = new Uint8Array(analizador.fftSize)
  analizador.getByteTimeDomainData(datos)
  let suma = 0
  for (const v of datos) {
    const x = (v - 128) / 128
    suma += x * x
  }
  // RMS amplificado para que la barra se mueva con voz normal
  nivel.value = Math.min(1, Math.sqrt(suma / datos.length) * 4)
  animacion = requestAnimationFrame(medirNivel)
}

async function iniciarMic() {
  pararMic()
  errorMic.value = ''
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: restriccionDispositivo(media.microfono),
    })
    if (!abierto.value) {
      stream.getTracks().forEach((p) => p.stop())
      return
    }
    streamMic = stream
    contexto ??= new AudioContext()
    if (contexto.state === 'suspended') await contexto.resume()
    analizador = contexto.createAnalyser()
    analizador.fftSize = 512
    contexto.createMediaStreamSource(stream).connect(analizador)
    medirNivel()
  } catch (error) {
    errorMic.value = 'No se ha podido abrir el micrófono.'
    console.warn('Micrófono:', error?.name)
  }
}

async function iniciarCam() {
  pararCam()
  errorCam.value = ''
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: restriccionDispositivo(media.camara),
    })
    if (!abierto.value) {
      stream.getTracks().forEach((p) => p.stop())
      return
    }
    streamCam = stream
    if (video.value) video.value.srcObject = stream
  } catch (error) {
    errorCam.value = 'No se ha podido abrir la cámara.'
    console.warn('Cámara:', error?.name)
  }
}

async function abrir() {
  abierto.value = true
  await Promise.all([iniciarMic(), iniciarCam()])
  // con permiso concedido ya hay nombres de dispositivo
  await listarDispositivos()
}

function cerrar() {
  abierto.value = false
  pararMic()
  pararCam()
}

function alternar() {
  if (abierto.value) cerrar()
  else void abrir()
}

// Pitido corto por la salida elegida
async function probarAltavoz() {
  if (probando.value) return
  probando.value = true
  try {
    contexto ??= new AudioContext()
    if (contexto.state === 'suspended') await contexto.resume()
    const destino = contexto.createMediaStreamDestination()
    const oscilador = contexto.createOscillator()
    const ganancia = contexto.createGain()
    oscilador.frequency.value = 523.25
    ganancia.gain.setValueAtTime(0.0001, contexto.currentTime)
    ganancia.gain.exponentialRampToValueAtTime(0.3, contexto.currentTime + 0.05)
    ganancia.gain.exponentialRampToValueAtTime(0.0001, contexto.currentTime + 0.8)
    oscilador.connect(ganancia).connect(destino)

    const audio = new Audio()
    audio.srcObject = destino.stream
    await aplicarSalidaAudio(audio, media.altavoz)
    await audio.play()
    oscilador.start()
    oscilador.stop(contexto.currentTime + 0.85)
    await new Promise((resolver) => { oscilador.onended = resolver })
    audio.pause()
    audio.srcObject = null
  } catch (error) {
    console.warn('Prueba de altavoz:', error?.name)
  } finally {
    probando.value = false
  }
}

watch(() => media.microfono, () => { if (abierto.value) void iniciarMic() })
watch(() => media.camara, () => { if (abierto.value) void iniciarCam() })
watch(video, (el) => { if (el && streamCam) el.srcObject = streamCam })

onMounted(() => {
  void listarDispositivos()
  navigator.mediaDevices?.addEventListener?.('devicechange', listarDispositivos)
})

onUnmounted(() => {
  navigator.mediaDevices?.removeEventListener?.('devicechange', listarDispositivos)
  cerrar()
  void contexto?.close()
  contexto = null
})
</script>

<template>
  <section class="config" aria-labelledby="config-title">
    <header class="config-header">
      <h2 id="config-title">Micrófono, altavoz y cámara</h2>
      <button type="button" class="config-toggle" :aria-expanded="abierto" @click="alternar">
        {{ abierto ? 'Cerrar' : 'Configurar' }}
      </button>
    </header>

    <div v-if="abierto" class="config-body">
      <div class="config-fields">
        <div class="campo">
          <label for="cfg-mic">Entrada de audio (micrófono)</label>
          <select id="cfg-mic" :value="media.microfono" @change="media.elegirMicrofono($event.target.value)">
            <option value="">Por defecto del sistema</option>
            <option v-for="(d, i) in microfonos" :key="d.deviceId" :value="d.deviceId">
              {{ etiqueta(d, i, 'Micrófono') }}
            </option>
          </select>
          <span class="medidor" aria-hidden="true">
            <span class="medidor-barra" :style="{ width: nivelPorcentaje }"></span>
          </span>
          <small v-if="errorMic" class="error">{{ errorMic }}</small>
          <small v-else>Habla para comprobar que la barra se mueve.</small>
        </div>

        <div class="campo">
          <label for="cfg-out">Salida de audio (altavoz)</label>
          <select id="cfg-out" :value="media.altavoz" :disabled="!soportaSalida"
            @change="media.elegirAltavoz($event.target.value)">
            <option value="">Por defecto del sistema</option>
            <option v-for="(d, i) in altavoces" :key="d.deviceId" :value="d.deviceId">
              {{ etiqueta(d, i, 'Altavoz') }}
            </option>
          </select>
          <button type="button" class="probar" :disabled="probando" @click="probarAltavoz">
            {{ probando ? 'Sonando…' : 'Probar sonido' }}
          </button>
          <small v-if="!soportaSalida">
            Tu navegador no permite elegir la salida: se usará la del sistema.
          </small>
        </div>

        <div class="campo">
          <label for="cfg-cam">Cámara</label>
          <select id="cfg-cam" :value="media.camara" @change="media.elegirCamara($event.target.value)">
            <option value="">Por defecto del sistema</option>
            <option v-for="(d, i) in camaras" :key="d.deviceId" :value="d.deviceId">
              {{ etiqueta(d, i, 'Cámara') }}
            </option>
          </select>
          <small v-if="errorCam" class="error">{{ errorCam }}</small>
        </div>
      </div>

      <div class="preview">
        <video ref="video" autoplay muted playsinline></video>
        <span v-if="errorCam" class="preview-vacio">Sin cámara</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.config {
  margin-top: 24px;
  padding: 12px 14px;
  border: 4px solid var(--wood, #8a5028);
  outline: 1px solid var(--ink, #1b213b);
  background: #e8dcc1;
  box-shadow: inset 0 0 0 3px #ead9b5, 0 3px 0 var(--ink, #1b213b);
  color: var(--ink, #1b213b);
}

.config-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.config-header h2 {
  font-size: 18px;
}

.config-toggle,
.probar {
  padding: 6px 12px;
  border: 2px solid var(--ink, #1b213b);
  background: var(--wood, #8a5028);
  box-shadow: 0 3px 0 var(--ink, #1b213b);
  color: var(--cream, #f7f5ec);
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.probar {
  justify-self: start;
  background: var(--forest, #4c8237);
}

.config-toggle:disabled,
.probar:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.config-toggle:focus-visible,
.probar:focus-visible,
select:focus-visible {
  outline: 3px solid var(--sand, #d6aa69);
  outline-offset: 2px;
}

.config-body {
  display: grid;
  grid-template-columns: 1fr 240px;
  gap: 16px;
  margin-top: 12px;
}

.config-fields {
  display: grid;
  gap: 12px;
}

.campo {
  display: grid;
  gap: 5px;
  font-weight: 600;
}

.campo small {
  color: #66523e;
  font-size: 12px;
  font-weight: 400;
}

.campo small.error {
  color: var(--brick, #bf2a23);
}

select {
  min-width: 0;
  padding: 6px 8px;
  border: 2px solid var(--wood, #8a5028);
  background: var(--cream, #f7f5ec);
  color: var(--ink, #1b213b);
  font: inherit;
  font-weight: 400;
}

.medidor {
  display: block;
  height: 10px;
  border: 2px solid var(--wood, #8a5028);
  background: var(--cream, #f7f5ec);
}

.medidor-barra {
  display: block;
  height: 100%;
  background: var(--forest, #4c8237);
  transition: width 60ms linear;
}

.preview {
  position: relative;
  align-self: start;
  aspect-ratio: 4 / 3;
  border: 3px solid var(--wood, #8a5028);
  background: var(--ink, #1b213b);
}

.preview video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.preview-vacio {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--cream, #f7f5ec);
}

@media (max-width: 640px) {
  .config-body {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .medidor-barra {
    transition: none;
  }
}
</style>
