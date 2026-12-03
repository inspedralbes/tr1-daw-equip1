import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useChatStore = defineStore('chat', () => {
  const missatges = ref([])

  function afegirMissatge(missatge) {
    missatges.value.push(missatge)
    if (missatges.value.length > 100) {
      missatges.value.shift()
    }
  }

  function netejar() {
    missatges.value = []
  }

  return { missatges, afegirMissatge, netejar }
})