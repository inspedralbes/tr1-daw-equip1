<script setup>
import { watch, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { reproducirSonido } from '@/sonidosUI.js'

// Música del menú: suena en todas las pantallas menos en la partida
const PANTALLAS_DE_JUEGO = ['plaza', 'partida']
const VOLUMEN_MUSICA = 0.3

const musica = new Audio()
// El ogg se repite sin hueco; si el navegador no lo sabe reproducir, se usa el mp3
musica.src = musica.canPlayType('audio/ogg; codecs="vorbis"')
  ? '/assets/sonidos/musica-menu.ogg'
  : '/assets/sonidos/musica-menu.mp3'
musica.loop = true
musica.volume = VOLUMEN_MUSICA

const ruta = useRoute()
let enMenu = false

// El navegador no deja sonar nada hasta que el usuario hace clic o pulsa una tecla
function reproducir() {
  if (!enMenu) return
  musica.play().then(dejarDeEsperarGesto).catch(esperarGesto)
}
function esperarGesto() {
  window.addEventListener('pointerdown', reproducir)
  window.addEventListener('keydown', reproducir)
}
function dejarDeEsperarGesto() {
  window.removeEventListener('pointerdown', reproducir)
  window.removeEventListener('keydown', reproducir)
}

watch(
  () => ruta.name,
  (nombre) => {
    // Mientras el router no ha resuelto la primera pantalla, el nombre es undefined
    if (nombre === undefined) return
    enMenu = !PANTALLAS_DE_JUEGO.includes(nombre)
    if (enMenu) {
      reproducir()
    } else {
      dejarDeEsperarGesto()
      musica.pause()
      musica.currentTime = 0 // al volver al menú empieza desde el principio
    }
  },
  { immediate: true },
)

// Sonido al pulsar cualquier botón o enlace del menú.
// Los que tienen data-sin-sonido ponen su propio sonido.
function alHacerClic(evento) {
  if (!enMenu) return
  const boton = evento.target.closest('button, a, [role="button"]')
  if (!boton || boton.disabled || boton.closest('[data-sin-sonido]')) return
  reproducirSonido('button')
}
document.addEventListener('click', alHacerClic)

onBeforeUnmount(() => {
  document.removeEventListener('click', alHacerClic)
  dejarDeEsperarGesto()
  musica.pause()
})
</script>

<template>
  <RouterView />
</template>
