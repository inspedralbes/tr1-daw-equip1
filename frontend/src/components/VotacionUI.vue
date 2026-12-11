<!--
  Panel de la votación: aviso de ir a la plaza, contador y desplegable para votar.
  El servidor manda la fase ('dia', 'aviso', 'debate', 'votando', 'noche') y cuántos segundos dura.
  En 'dia' y 'noche' no se muestra nada.
-->
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { socket } from '@/socket';

// Valor de la opción "abstenerme" del desplegable (al servidor se envía null)
const ABSTENCION = 'abstencion';

const fase = ref('dia');
const segundos = ref(0);
const candidatos = ref([]);       // jugadores que se pueden votar
const votoElegido = ref('');      // id elegido en el desplegable (o ABSTENCION)
const yaHeVotado = ref(false);
const meHeAbstenido = ref(false);
const estoyVivo = ref(true);      // false si estoy muerto: no puedo votar
const resultado = ref(null);      // texto del resultado, o null

let intervalo = null;
let temporizadorResultado = null;

// Formato m:ss, por ejemplo 1:00 o 0:07
const tiempo = computed(() => {
  const minutos = Math.floor(segundos.value / 60);
  const resto = segundos.value % 60;
  return minutos + ':' + String(resto).padStart(2, '0');
});

// Cada segundo baja el contador
function empezarContador(total) {
  clearInterval(intervalo);
  segundos.value = total;
  intervalo = setInterval(() => {
    if (segundos.value > 0) {
      segundos.value = segundos.value - 1;
    }
  }, 1000);
}

function alRecibirFase(datos) {
  if (datos.fase === 'noche' && fase.value === 'resultado') {
    return;
  }
  clearTimeout(temporizadorResultado);
  temporizadorResultado = null;
  fase.value = datos.fase;
  resultado.value = null;
  empezarContador(datos.segundos);

  if (datos.fase === 'votando') {
    // La lista solo trae a los vivos: si no estoy en ella, estoy muerto
    estoyVivo.value = datos.candidatos.some((c) => c.id === socket.id);
    candidatos.value = datos.candidatos.filter((c) => c.id !== socket.id);
    votoElegido.value = '';
    yaHeVotado.value = false;
    meHeAbstenido.value = false;
  }
}

function alRecibirResultado(datos) {
  fase.value = 'resultado';
  clearInterval(intervalo);
  clearTimeout(temporizadorResultado);

  if (datos.eliminado === null) {
    resultado.value = 'Nadie ha sido eliminado.';
  } else if (datos.eliminado.id === socket.id) {
    resultado.value = 'Has sido eliminado.';
  } else {
    resultado.value = datos.eliminado.nom + ' ha sido eliminado.';
  }

  temporizadorResultado = setTimeout(() => {
    resultado.value = null;
    fase.value = 'noche';
    temporizadorResultado = null;
  }, 5000);
}

function votar() {
  if (votoElegido.value === '') {
    return;
  }
  if (votoElegido.value === ABSTENCION) {
    socket.emit('votacion:votar', null);   // null = me abstengo
    meHeAbstenido.value = true;
  } else {
    socket.emit('votacion:votar', votoElegido.value);
  }
  yaHeVotado.value = true;
}

onMounted(() => {
  socket.on('votacion:fase', alRecibirFase);
  socket.on('votacion:resultado', alRecibirResultado);
});

onBeforeUnmount(() => {
  clearInterval(intervalo);
  clearTimeout(temporizadorResultado);
  socket.off('votacion:fase', alRecibirFase);
  socket.off('votacion:resultado', alRecibirResultado);
});
</script>

<template>
  <!-- Aviso pequeño de 10 segundos -->
  <div v-if="fase === 'aviso'" class="aviso-plaza">
    Serás redirigido a la plaza en <strong>{{ segundos }}</strong>
  </div>

  <!-- Contador discreto del debate en la plaza -->
  <div v-else-if="fase === 'debate'" class="debate">
    Reunión · {{ tiempo }}
  </div>

  <!-- Desplegable para votar -->
  <div v-else-if="fase === 'votando'" class="votacion">
    <h2>¿Quién debe ser eliminado?</h2>
    <p class="contador">{{ tiempo }}</p>

    <p v-if="!estoyVivo">Estás muerto: no puedes votar.</p>
    <p v-else-if="meHeAbstenido">Te has abstenido. Esperando al resto…</p>
    <p v-else-if="yaHeVotado">Voto enviado. Esperando al resto…</p>
    <div v-else>
      <select v-model="votoElegido">
        <option value="" disabled>Elige una opción</option>
        <option v-for="candidato in candidatos" :key="candidato.id" :value="candidato.id">
          {{ candidato.nom }}
        </option>
        <option :value="ABSTENCION">Abstenerme (no votar)</option>
      </select>
      <button type="button" @click="votar">Votar</button>
    </div>
  </div>

  <!-- Resultado -->
  <div v-else-if="fase === 'resultado'" class="votacion">
    <h2>{{ resultado }}</h2>
  </div>
</template>

<style scoped>
/* Aviso pequeño y contador del debate: barras finas, centradas y POR DEBAJO del reloj
   del día (el reloj ocupa los primeros ~78 px de arriba) */
.aviso-plaza,
.debate {
  position: absolute;
  top: 88px;
  left: 50%;
  z-index: 4;
  transform: translateX(-50%);
  padding: 4px 12px;
  background: #f2e6c8;
  color: #2a1e14;
  border: 2px solid #4a2e1c;
  border-radius: 4px;
  font-family: 'Pixelify Sans', monospace;
  font-size: 14px;
  white-space: nowrap;
}

/* El contador del debate es más discreto: transparente y sin marco llamativo */
.debate {
  padding: 2px 10px;
  background: rgba(30, 37, 71, 0.55);
  color: #f2e6c8;
  border: none;
  font-size: 13px;
}

.votacion {
  position: absolute;
  top: 88px;
  left: 50%;
  /* Por encima de los vídeos del debate (20) y de los avisos de error de voz (21) */
  z-index: 25;
  transform: translateX(-50%);
  min-width: 260px;
  padding: 12px 20px;
  text-align: center;
  background: #f2e6c8;
  color: #2a1e14;
  border: 4px solid #4a2e1c;
  border-radius: 6px;
  font-family: 'Pixelify Sans', monospace;
}

.votacion h2 {
  margin: 0 0 6px;
  font-size: 20px;
}

.votacion p {
  margin: 4px 0;
}

.contador {
  font-size: 32px;
  font-weight: bold;
  color: #8e2525;
}

.votacion select,
.votacion button {
  padding: 6px 10px;
  font-family: inherit;
  font-size: 16px;
  border: 3px solid #2a1e14;
  border-radius: 4px;
}

.votacion button {
  margin-left: 8px;
  background: #f2c14e;
  cursor: pointer;
}
</style>