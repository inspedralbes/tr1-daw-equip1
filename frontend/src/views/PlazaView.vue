
<!--
  Pantalla del juego. Une Phaser, Socket.IO y el sistema de voz.
-->
<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import PhaserCanvas from '@/components/PhaserCanvas.vue';
import DialogoPueblo from '@/components/DialogoPueblo.vue';
import { useRealtime } from '@/composables/useRealtime.js';
import { useUserStore } from '@/stores/user';
import { CASAS } from '@/game/constantes.js';

// Mi nombre, guardado en el login
const usuario = useUserStore();
let miNombre = usuario.nom;

if (miNombre === '') {
  miNombre = 'Anónimo';
}

// Conexión con el servidor
const {
  estadoRed,
  miCasa,
  miPersonaje,
  miRol,
  esDeNoche,
  jugadoresRemotos,
  estadoVoz,
  microfonoActivo,
  conectar,
  enviarMovimiento,
  pedirCambioDeMomento,
  alternarMicrofono,
  desconectar,
} = useRealtime();

// Datos que manda Phaser para mostrarlos en pantalla
const lienzo = ref(null);
const zona = ref('exterior');
const forma = ref('aldeano');
const aviso = ref(null);
const dialogo = ref(null);

// Panel de información
const panelAbierto = ref(false);

// Textos y números del panel
const momentoDelDia = computed(() => {
  return esDeNoche.value ? 'Noche' : 'Día';
});

const nombreDeMiRol = computed(() => {
  if (miRol.value === null) {
    return 'Se sabrá la primera noche';
  }

  return miRol.value.rol;
});

const nombreDeMiCasa = computed(() => {
  if (miCasa.value === null) {
    return '-';
  }

  return miCasa.value + ' (' + CASAS[miCasa.value] + ')';
});

const numeroDeJugadores = computed(() => {
  return Object.keys(jugadoresRemotos.value).length + 1;
});

function abrirOCerrarPanel(evento) {
  panelAbierto.value = !panelAbierto.value;
  evento.currentTarget.blur();
}

// Phaser ha cargado el mapa: me conecto al servidor
function alEstarLaEscenaLista() {
  conectar();
}

// El servidor me ha dado casa: Phaser crea mi jugador
watch([miCasa, miPersonaje], ([casa, personaje]) => {
  if (casa !== null && personaje !== null && lienzo.value) {
    lienzo.value.ponerMiCasa(casa, miNombre, personaje);
  }
});

// El servidor me ha dicho mi rol: se lo paso a Phaser
watch(miRol, (datos) => {
  if (datos !== null && lienzo.value) {
    lienzo.value.ponerMiRol(datos);
  }
});

// El servidor dice si es de día o de noche
watch(esDeNoche, (noche) => {
  if (dialogo.value !== null) {
    alCerrarDialogo();
  }

  if (lienzo.value) {
    lienzo.value.ponerMomento(noche);
  }
});

// Ha cambiado la lista de los demás
watch(jugadoresRemotos, (jugadores) => {
  if (lienzo.value) {
    lienzo.value.enviarJugadores(jugadores);
  }
});

// Me he movido: envío mi posición
function alMoverme(estado) {
  enviarMovimiento(estado);
}

function alAbrirDialogo(datos) {
  dialogo.value = datos;
}

function alCerrarDialogo() {
  dialogo.value = null;

  if (lienzo.value) {
    lienzo.value.avisarDialogoCerrado();
  }
}

// Al salir de la pantalla se cierra la conexión
onBeforeUnmount(() => {
  desconectar();
});
</script>

<template>
  <main class="pantalla">
    <PhaserCanvas
      ref="lienzo"
      @escena-lista="alEstarLaEscenaLista"
      @movimiento-local="alMoverme"
      @cambio-zona="zona = $event"
      @pedir-cambio-noche="pedirCambioDeMomento"
      @cambio-forma="forma = $event"
      @aviso-cercano="aviso = $event"
      @abrir-dialogo="alAbrirDialogo"
    />

    <p v-if="aviso && !dialogo" class="aviso">
      [E] {{ aviso }}
    </p>

    <DialogoPueblo
      v-if="dialogo"
      :dialogo="dialogo"
      @cerrar="alCerrarDialogo"
    />

    <!-- Botón para abrir y cerrar el panel -->
    <button
      type="button"
      class="boton-panel"
      :class="{ 'con-panel': panelAbierto }"
      @click="abrirOCerrarPanel"
    >
      <span v-if="panelAbierto">Cerrar ▶</span>
      <span v-else>◀ Partida</span>
    </button>

    <!-- Panel con la información de la partida -->
    <aside class="panel" :class="{ abierto: panelAbierto }">
      <h1>El Pueblo Duerme</h1>

      <section>
        <h2>Tú</h2>
        <p><strong>Nombre:</strong> {{ miNombre }}</p>
        <p><strong>Casa:</strong> {{ nombreDeMiCasa }}</p>
        <p><strong>Zona:</strong> {{ zona }}</p>
        <p><strong>Rol:</strong> {{ nombreDeMiRol }}</p>
        <p><strong>Forma:</strong> {{ forma }}</p>
      </section>

      <section>
        <h2>Partida</h2>
        <p><strong>Momento:</strong> {{ momentoDelDia }}</p>
        <p><strong>Red:</strong> {{ estadoRed }}</p>
      </section>

      <!-- Control de voz -->
      <section>
        <h2>Voz</h2>

        <p><strong>Estado:</strong> {{ estadoVoz }}</p>

        <p v-if="esDeNoche">
          La voz está desactivada durante la noche.
        </p>

        <button
          type="button"
          class="boton-voz"
          :disabled="esDeNoche || estadoVoz === 'No se ha podido acceder al micrófono' || estadoVoz === 'Esperando conexión'"
          @click="alternarMicrofono"
        >
          {{ microfonoActivo ? 'Silenciar micrófono' : 'Activar micrófono' }}
        </button>
      </section>

      <section>
        <h2>Jugadores ({{ numeroDeJugadores }})</h2>

        <ul>
          <li>{{ miNombre }} (tú)</li>

          <li
            v-for="jugador in jugadoresRemotos"
            :key="jugador.id"
          >
            {{ jugador.nom }} · casa {{ jugador.casa }}
          </li>
        </ul>
      </section>

      <section>
        <h2>Controles</h2>

        <p class="controles">
          WASD / flechas: andar<br />
          E: usar el tablón o el pozo<br />
          N: hacer de noche / de día (para todos)<br />
          De noche: los lobos salen en la plaza y los aldeanos duermen
        </p>
      </section>
    </aside>
  </main>
</template>

<style scoped>
/* El juego ocupa toda la ventana */
.pantalla {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #1b2238;
}

.aviso {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 12px;
  background: #1e2547;
  color: #ffe88c;
  font-family: monospace;
  font-size: 16px;
  border-radius: 4px;
}

/* Botón del panel */
.boton-panel {
  position: absolute;
  top: 16px;
  right: 0;
  z-index: 2;
  padding: 8px 14px;
  font-family: 'Pixelify Sans', monospace;
  font-size: 16px;
  color: #2a1e14;
  background: #f2c14e;
  border: 3px solid #2a1e14;
  border-right: none;
  border-radius: 6px 0 0 6px;
  cursor: pointer;
  transition: right 0.3s;
}

.boton-panel.con-panel {
  right: 300px;
}

/* Panel escondido */
.panel {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 1;
  width: 300px;
  height: 100%;
  box-sizing: border-box;
  padding: 20px;
  overflow-y: auto;
  background: #f2e6c8;
  color: #2a1e14;
  border-left: 4px solid #4a2e1c;
  font-family: 'Pixelify Sans', monospace;
  font-size: 15px;
  transform: translateX(100%);
  transition: transform 0.3s;
}

/* Panel abierto */
.panel.abierto {
  transform: translateX(0);
}

.panel h1 {
  margin: 0 0 12px;
  font-size: 24px;
}

.panel h2 {
  margin: 16px 0 6px;
  font-size: 18px;
  color: #7a3b1e;
}

.panel p {
  margin: 4px 0;
}

.panel ul {
  margin: 0;
  padding-left: 18px;
}

.controles {
  color: #5a4a3a;
}

/* Botón del micrófono */
.boton-voz {
  margin-top: 8px;
  padding: 8px 12px;
  background: #7a3b1e;
  color: white;
  border: 2px solid #2a1e14;
  border-radius: 4px;
  font-family: 'Pixelify Sans', monospace;
  cursor: pointer;
}

.boton-voz:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>