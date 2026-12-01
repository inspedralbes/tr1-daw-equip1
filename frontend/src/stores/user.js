import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', () => {
  const nom = ref(localStorage.getItem('nom') || '')
  const avatar = ref('')

  function guardarUsuari(nouNom, nouAvatar) {
    nom.value = nouNom
    avatar.value = nouAvatar
    localStorage.setItem('nom', nouNom)
  }

  return { nom, avatar, guardarUsuari }
})