import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useChatStore = defineStore('chat', () => {
  // Cada missatge: { id, nom, avatar, text }
  const missatges = ref([])

  function afegirMissatge(missatge) {
    missatges.value.push(missatge)
    // Només guardem els últims 100 per no omplir la memòria
    if (missatges.value.length > 100) {
      missatges.value.shift()
    }
  }

  function netejar() {
    missatges.value = []
  }

  return { missatges, afegirMissatge, netejar }
})