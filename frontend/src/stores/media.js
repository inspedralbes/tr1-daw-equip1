import { ref } from 'vue'
import { defineStore } from 'pinia'

// Claves de localStorage para recordar los dispositivos elegidos
const CLAVES = {
  microfono: 'media:microfono',
  altavoz: 'media:altavoz',
  camara: 'media:camara',
}

function leer(clave) {
  try {
    return localStorage.getItem(clave) || ''
  } catch {
    return ''
  }
}

function escribir(clave, valor) {
  try {
    if (valor) localStorage.setItem(clave, valor)
    else localStorage.removeItem(clave)
  } catch {
    // sin localStorage (modo privado, tests...): solo se guarda en memoria
  }
}

export const useMediaStore = defineStore('media', () => {
  // 'pendent' (encara no s'ha demanat), 'concedit' o 'denegat'
  const estat = ref('pendent')

  // deviceId elegidos; '' = dispositivo por defecto del sistema
  const microfono = ref(leer(CLAVES.microfono))
  const altavoz = ref(leer(CLAVES.altavoz))
  const camara = ref(leer(CLAVES.camara))

  function guardarEstat(nouEstat) {
    estat.value = nouEstat
  }

  function elegirMicrofono(id) {
    microfono.value = id || ''
    escribir(CLAVES.microfono, microfono.value)
  }

  function elegirAltavoz(id) {
    altavoz.value = id || ''
    escribir(CLAVES.altavoz, altavoz.value)
  }

  function elegirCamara(id) {
    camara.value = id || ''
    escribir(CLAVES.camara, camara.value)
  }

  return {
    estat,
    microfono,
    altavoz,
    camara,
    guardarEstat,
    elegirMicrofono,
    elegirAltavoz,
    elegirCamara,
  }
})

// Restricción de getUserMedia para un deviceId ('' => cualquiera)
export function restriccionDispositivo(deviceId, extra = {}) {
  if (!deviceId) return Object.keys(extra).length ? extra : true
  return { ...extra, deviceId: { ideal: deviceId } }
}

// Cambia la salida de audio de un elemento <audio>/<video> si el navegador lo permite
export async function aplicarSalidaAudio(elemento, deviceId) {
  if (!elemento || typeof elemento.setSinkId !== 'function') return
  if ((elemento.sinkId || '') === (deviceId || '')) return
  try {
    await elemento.setSinkId(deviceId || '')
  } catch (error) {
    console.warn('No se ha podido cambiar la salida de audio:', error?.name)
  }
}
