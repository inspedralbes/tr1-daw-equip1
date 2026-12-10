import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

const CLAVE_DISPOSITIVOS = 'dispositivosMedia'

function leerGuardados() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_DISPOSITIVOS)) ?? {}
  } catch {
    return {}
  }
}

export const useMediaStore = defineStore('media', () => {
  // 'pendent' (encara no s'ha demanat), 'concedit' o 'denegat'
  const estat = ref('pendent')

  // '' significa el dispositivo predeterminado del sistema
  const guardados = leerGuardados()
  const microfonoId = ref(guardados.microfonoId ?? '')
  const altavozId = ref(guardados.altavozId ?? '')
  const camaraId = ref(guardados.camaraId ?? '')

  watch([microfonoId, altavozId, camaraId], ([microfono, altavoz, camara]) => {
    try {
      localStorage.setItem(CLAVE_DISPOSITIVOS, JSON.stringify({
        microfonoId: microfono,
        altavozId: altavoz,
        camaraId: camara,
      }))
    } catch {
      // localStorage no disponible: la selección solo dura esta sesión
    }
  })

  function guardarEstat(nouEstat) {
    estat.value = nouEstat
  }

  return { estat, guardarEstat, microfonoId, altavozId, camaraId }
})

// Restricción de getUserMedia para un dispositivo elegido ('' = predeterminado)
export function restriccionDispositivo(id, extra = {}) {
  return id ? { ...extra, deviceId: { ideal: id } } : (Object.keys(extra).length ? extra : true)
}

export const soportaSalidaAudio = typeof HTMLMediaElement !== 'undefined' &&
  'setSinkId' in HTMLMediaElement.prototype
