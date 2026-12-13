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
    return 'Dia ' + props.tiempo.dia + ' · ' + minutos + ':' + segundos;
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

<style scoped>
.reloj {
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 14px;
    background: #1e2547;
    color: #ffe88c;
    border-radius: 8px;
    font-family: 'Press Start 2P', monospace;
    font-size: 12px;
    line-height: 1.6;
}

/* Ventana de 48 x 24: lo que sobresale por abajo no se ve */
.horizonte {
    width: 48px;
    height: 24px;
    overflow: hidden;
    border-bottom: 2px solid #888780;
}

/* Círculo: mitad de arriba amarilla (sol), mitad de abajo gris (luna) */
.esfera {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: linear-gradient(#ffd84a 50%, #b9bcc6 50%);
    transition: transform 1s linear;
}
</style>