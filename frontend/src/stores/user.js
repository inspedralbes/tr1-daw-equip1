import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', () => {
  const nom = ref(localStorage.getItem('nom') || '')
  // Token que da el servidor al hacer login de tester. Vacío = jugador normal.
  const token = ref(localStorage.getItem('tokenTester') || '')
  const esTester = computed(() => Boolean(token.value))

  function guardarUsuari(nouNom) {
    nom.value = nouNom
    localStorage.setItem('nom', nouNom)
  }

  // Login de tester: el usuario se usa como nombre en el juego
  function guardarTester(usuario, nouToken) {
    guardarUsuari(usuario)
    token.value = nouToken
    localStorage.setItem('tokenTester', nouToken)
  }

  // Volver a la pantalla de login: se borra el nombre y también el modo tester
  function limpiarNom() {
    nom.value = ''
    token.value = ''
    localStorage.removeItem('nom')
    localStorage.removeItem('tokenTester')
  }

  return { nom, token, esTester, guardarUsuari, guardarTester, limpiarNom }
})
