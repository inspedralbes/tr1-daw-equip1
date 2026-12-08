<!--
  Ventana del tablón y del pozo, encima del juego.
  Recibe por props: { titulo, icono, paginas: [{ subtitulo, texto }] }
  Cuando se cierra, envía el evento "cerrar".
-->
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';

const props = defineProps({
  dialogo: { type: Object, required: true },
});
const emit = defineEmits(['cerrar']);

const pagina = ref(0);   // página que se ve, empieza en 0
const momentoEnQueSeAbrio = performance.now();

// Valores que Vue recalcula solo cuando cambia la página
const paginaActual = computed(() => {
  return props.dialogo.paginas[pagina.value];
});
const totalDePaginas = computed(() => {
  return props.dialogo.paginas.length;
});
const esLaUltima = computed(() => {
  return pagina.value === totalDePaginas.value - 1;
});
const rutaDelIcono = computed(() => {
  return '/assets/pueblo/ui/' + props.dialogo.icono + '.png';
});

function siguiente() {
  if (esLaUltima.value) {
    emit('cerrar');
  } else {
    pagina.value = pagina.value + 1;
  }
}

function anterior() {
  if (pagina.value > 0) {
    pagina.value = pagina.value - 1;
  }
}

// Teclas de la ventana: E, Enter o espacio para seguir, Esc para cerrar, A/D o flechas para cambiar de página
function alPulsarTecla(evento) {
  // Se ignora la E que ha abierto la ventana (se pulsó antes de abrirla)
  if (evento.timeStamp <= momentoEnQueSeAbrio) {
    return;
  }
  // Se ignora una tecla mantenida pulsada
  if (evento.repeat) {
    return;
  }

  const tecla = evento.key.toLowerCase();
  if (tecla === 'e' || tecla === 'enter' || tecla === ' ') {
    evento.preventDefault();   // el espacio no baja la página
    siguiente();
  } else if (tecla === 'escape') {
    emit('cerrar');
  } else if (tecla === 'arrowleft' || tecla === 'a') {
    anterior();
  } else if (tecla === 'arrowright' || tecla === 'd') {
    if (!esLaUltima.value) {
      siguiente();
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', alPulsarTecla);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', alPulsarTecla);
});
</script>
<template>
  <div class="dialogo" role="dialog" :aria-label="dialogo.titulo">
    <div class="cabecera">
      <img :src="rutaDelIcono" alt="" class="icono" />
      <h2>{{ dialogo.titulo }}</h2>
      <span v-if="totalDePaginas > 1" class="contador">{{ pagina + 1 }}/{{ totalDePaginas }}</span>
    </div>

    <h3>{{ paginaActual.subtitulo }}</h3>
    <p class="texto">{{ paginaActual.texto }}</p>

    <div class="botones">
      <button v-if="pagina > 0" type="button" @click="anterior">◀ Anterior</button>
      <button type="button" class="principal" @click="siguiente">
        <span v-if="esLaUltima">Cerrar</span>
        <span v-else>Siguiente ▶</span>
      </button>
    </div>
    <p class="ayuda-teclas">E / Enter: siguiente · Esc: cerrar</p>
  </div>
</template>

<style scoped>
.dialogo {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);   /* centrada */
  width: 560px;
  max-width: calc(100% - 32px);
  box-sizing: border-box;
  padding: 16px 20px 12px;
  background: #f2e6c8;
  color: #2a1e14;
  border: 4px solid #4a2e1c;
  border-radius: 6px;
  box-shadow: 0 0 0 4px #9a6638, 0 8px 0 4px rgba(0, 0, 0, 0.35);
  font-family: 'Pixelify Sans', monospace;
}

.cabecera {
  display: flex;
  align-items: center;
  gap: 10px;
}

.icono {
  width: 40px;
  height: 48px;
  image-rendering: pixelated;   /* el icono no se ve borroso */
}

h2 {
  margin: 0;
  font-size: 24px;
}

.contador {
  margin-left: auto;
  font-size: 16px;
  color: #7a5232;
}

h3 {
  margin: 10px 0 4px;
  font-size: 18px;
  color: #7a3b1e;
}

.texto {
  margin: 0;
  min-height: 96px;
  font-size: 17px;
  line-height: 1.45;
  white-space: pre-line;   /* respeta los saltos de línea de textos.js */
}

.botones {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

button {
  font-family: inherit;
  font-size: 16px;
  padding: 6px 14px;
  border: 3px solid #2a1e14;
  border-radius: 4px;
  background: #e8d8b0;
  color: #2a1e14;
  cursor: pointer;
}

button.principal {
  background: #f2c14e;
  box-shadow: 0 3px 0 #9a7420;
}

.ayuda-teclas {
  margin: 6px 0 0;
  font-size: 13px;
  color: #7a6a58;
  text-align: right;
}
</style>
