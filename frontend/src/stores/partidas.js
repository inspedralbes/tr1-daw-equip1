import { defineStore } from 'pinia'
import { ref } from 'vue'
import { socket } from '@/socket' // el mismo socket que ya usáis

export const usePartidasStore = defineStore('partidas', () => {
  const partidas = ref([])      // lista pública para /salas
  const salaActual = ref(null)  // la partida en la que estoy

  socket.on('partidas:lista', (lista) => (partidas.value = lista))
  socket.on('sala:actualizada', (sala) => {
    if (salaActual.value?.id === sala.id) salaActual.value = sala
  })

  function cargarLista() {
    socket.emit('partidas:solicitarLista')
  }

  function crear(datos, nom) {
    return new Promise((resolve) =>
      socket.emit('partidas:crear', datos, nom, (sala) => {
        salaActual.value = sala
        resolve(sala)
      })
    )
  }

  function unirse(datos, nom) {
    return new Promise((resolve) =>
      socket.emit('partidas:unirse', datos, nom, (res) => {
        if (res.sala) salaActual.value = res.sala
        resolve(res)
      })
    )
  }

  function comenzar() {
    socket.emit('partidas:comenzar')
  }

  function elegirSkin(skin) {
    return new Promise((resolve) =>
      socket.emit('partidas:elegirSkin', skin, resolve)
    )
  }

  function cambiarEstadoListo(listo) {
    socket.emit('partidas:estadoListo', listo)
  }

  function abandonar() {
    socket.emit('partidas:abandonar')
    salaActual.value = null
  }

  return {
    partidas,
    salaActual,
    cargarLista,
    crear,
    unirse,
    comenzar,
    elegirSkin,
    cambiarEstadoListo,
    abandonar
  }
})