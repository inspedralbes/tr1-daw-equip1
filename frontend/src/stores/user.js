import { ref } from 'vue'
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', () => {
  const nom = ref(localStorage.getItem('nom') || '')

  function guardarUsuari(nouNom) {
    nom.value = nouNom
    localStorage.setItem('nom', nouNom)
  }

  function limpiarNom() {
    nom.value = ''
    localStorage.removeItem('nom')
  }

  return { nom, guardarUsuari, limpiarNom }
})