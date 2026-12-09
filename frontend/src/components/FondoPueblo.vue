<!--
  Fondo animado de las pantallas de inicio (login, salas, crear sala y lobby).
  Es un vídeo del mapa del juego: la cámara da una vuelta lenta a la plaza mientras los aldeanos pasean.
  Dura 40 segundos y está hecho para repetirse sin que se note el corte.
-->
<template>
  <!--
    autoplay: empieza solo · muted: sin sonido (si no, el navegador no deja que empiece solo)
    loop: se repite siempre · playsinline: en el móvil no se abre a pantalla completa
    poster: la imagen que se ve mientras el vídeo se descarga
  -->
  <video
    class="fondo-pueblo"
    src="/assets/pueblo/fondo-pueblo.mp4"
    poster="/assets/pueblo/fondo-pueblo.jpg"
    autoplay
    muted
    loop
    playsinline
    aria-hidden="true"
  ></video>
</template>

<style scoped>
/* Ocupa toda la pantalla, detrás de todo. Un poco más grande que la ventana para que el
   desenfoque no deje bordes raros. Los filtros son los mismos que tenía la imagen de antes. */
.fondo-pueblo {
  position: fixed;
  z-index: -2;
  top: -12px;
  left: -12px;
  width: calc(100vw + 24px);
  height: calc(100vh + 24px);
  object-fit: cover; /* rellena la pantalla sin deformarse, como background-size: cover */
  filter: blur(2px) brightness(0.72) saturate(0.78);
  transform: scale(1.025);
  pointer-events: none; /* los clics lo atraviesan */
}
</style>
