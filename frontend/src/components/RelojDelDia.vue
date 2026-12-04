<script setup>
import { computed } from 'vue';

// El tiempo que manda el servidor: { segundos, duracion, esDeNoche, dia }
const props = defineProps({
  tiempo: { type: Object, required: true },
});

// Cuánto ha pasado de la fase, de 0 (acaba de empezar) a 1 (se acaba)
const progreso = computed(() => {
  const pasados = props.tiempo.duracion - props.tiempo.segundos;
  return pasados / props.tiempo.duracion;
});

// Grados que gira la esfera. Siempre suben, así nunca gira hacia atrás.
// Cada día completo (día + noche) es una vuelta entera de 360 grados.
const angulo = computed(() => {
  let grados = (props.tiempo.dia - 1) * 360;
  if (props.tiempo.esDeNoche) {
    grados = grados + 180;
  }
  grados = grados + progreso.value * 180;
  return grados;
});

// Texto debajo de la esfera, por ejemplo "Día 2 · 1:05"
const texto = computed(() => {
  const minutos = Math.floor(props.tiempo.segundos / 60);
  let segundos = String(props.tiempo.segundos % 60);
  if (segundos.length === 1) {
    segundos = '0' + segundos;
  }
  return 'Día ' + props.tiempo.dia + ' · ' + minutos + ':' + segundos;
});
</script>

<template>
  <div class="reloj">
    <!-- La caja solo deja ver la mitad de arriba de la esfera -->
    <div class="horizonte">
      <div class="esfera" :style="{ transform: 'rotate(' + angulo + 'deg)' }"></div>
    </div>
    <span class="texto">{{ texto }}</span>
  </div>
</template>