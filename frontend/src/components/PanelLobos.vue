<!--
  Panel que solo ven los lobos por la noche.
  Enseña qué ha elegido cada lobo y tiene el botón para abstenerse.
-->
<script setup>
import { computed } from 'vue';

const props = defineProps({
    // [{ id, nom, decision: 'pensando' | 'abstenerse' | 'atacar', victima: nombre o null }]
    votos: { type: Array, requiered: true },
    miId: { type: String, default: null },
});

const emit = defineEmits(['abstenerse']);

// Texto de lo que ha decidido un lobo
function textoDeLaDecision(voto) {
    if (voto.decision === 'pensando') {
        return 'pensando...';
    }
    if (voto.decision == 'abstenerse') { 
        return 'se abstiene';
    }
    return 'ataca a ' + voto.victima;
}

// Nombre que se enseña: "Tú" para mí y el nombre para los demás
function nombreDelLobo(voto) {
  if (voto.id === props.miId) {
    return 'Tú';
  }
  return voto.nom;
}

// Si todos atacan a la misma víctima, su nombre. Si no, null.
const victimaAcordada = computed(() => {
  let victima = null;
  for (const voto of props.votos) {
    if (voto.decision !== 'atacar') {
      return null;
    }
    if (victima === null) {
      victima = voto.victima;
    } else if (voto.victima !== victima) {
      return null;
    }
  }
  return victima;
});

function abstenerme(evento) {
  emit('abstenerse');
  // Se quita el foco del botón para que el Enter del juego no lo vuelva a pulsar
  evento.currentTarget.blur();
}
</script>

<template>
  <aside class="panel-lobos">
    <h2>La manada</h2>

    <ul>
      <li v-for="voto in votos" :key="voto.id">
        <strong>{{ nombreDelLobo(voto) }}:</strong> {{ textoDeLaDecision(voto) }}
      </li>
    </ul>

    <p v-if="victimaAcordada" class="acuerdo">{{ victimaAcordada }} morirá al amanecer</p>
    <p v-else class="ayuda">Ve a la casa de un aldeano y pulsa E encima de el. Si no elegís todos al mismo, no muere nadie.</p>

    <button type="button" @click="abstenerme">Abstenerse</button>
  </aside>
</template>

<style scoped>
/* Arriba a la izquierda, con colores de sangre */
.panel-lobos {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
  width: 240px;
  box-sizing: border-box;
  padding: 12px 14px;
  background: #2b1416;
  color: #f2e6c8;
  border: 3px solid #8c2a2a;
  border-radius: 6px;
  font-family: 'Pixelify Sans', monospace;
  font-size: 15px;
}

h2 {
  margin: 0 0 8px;
  font-family: 'Press Start 2P', monospace;
  font-size: 12px;
  color: #ff8a7a;
}

ul {
  margin: 0;
  padding-left: 18px;
}

p {
  margin: 8px 0;
  font-size: 13px;
}

.acuerdo {
  color: #ff8a7a;
}

.ayuda {
  color: #c9b8a0;
}

button {
  font-family: 'Press Start 2P', monospace;
  font-size: 10px;
  padding: 6px 10px;
  border: 2px solid #f2e6c8;
  border-radius: 4px;
  background: #5a2226;
  color: #f2e6c8;
  cursor: pointer;
}
</style>