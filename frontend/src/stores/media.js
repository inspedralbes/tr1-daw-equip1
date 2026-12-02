import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useMediaStore = defineStore('media', () => {
  // 'pendent' (encara no s'ha demanat), 'concedit' o 'denegat'
  const estat = ref('pendent')

  function guardarEstat(nouEstat) {
    estat.value = nouEstat
  }

  return { estat, guardarEstat }
})