import { defineStore } from 'pinia'
import { ref } from 'vue'
import { socket } from '@/socket' // el mismo socket que ya usáis

export const usePartidasStore = defineStore('partidas', () => {
  const partidas = ref([])      // lista pública para /salas
  const salaActual = ref(null)  // la partida en la que estoy
  const rolActual = ref(null)
  const rolPartidaId = ref(null)

  socket.on('partidas:lista', (lista) => (partidas.value = lista))
  socket.on('sala:actualizada', (sala) => {
    if (salaActual.value?.id === sala.id) salaActual.value = sala
  })
  socket.on('partida:rolAsignado', ({ partidaId, rol } = {}) => {
    if (
      salaActual.value?.id !== partidaId ||
      !['persona', 'lobo'].includes(rol)
    ) return

    rolActual.value = rol
    rolPartidaId.value = partidaId
  })

  function cargarLista() {
    socket.emit('partidas:solicitarLista')
  }

  function crear(datos, nom) {
    return new Promise((resolve) =>
      socket.emit('partidas:crear', datos, nom, (sala) => {
        if (sala.id) {
          salaActual.value = sala
          rolActual.value = null
          rolPartidaId.value = null
        }
        resolve(sala)
      })
    )
  }

  function unirse(datos, nom) {
    return new Promise((resolve) =>
      socket.emit('partidas:unirse', datos, nom, (res) => {
        if (res.sala) {
          salaActual.value = res.sala
          rolActual.value = null
          rolPartidaId.value = null
        }
        resolve(res)
      })
    )
  }

  function comenzar() {
    return new Promise((resolve) =>
      socket.emit('partidas:comenzar', resolve)
    )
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
    rolActual.value = null
    rolPartidaId.value = null
  }

  return {
    partidas,
    salaActual,
    rolActual,
    rolPartidaId,
    cargarLista,
    crear,
    unirse,
    comenzar,
    elegirSkin,
    cambiarEstadoListo,
    abandonar
  }
})