<!--
  Pantalla del juego. Une el juego (PhaserCanvas), la conexión con el servidor (useRealtime)
  y la ventana del tablón y del pozo (DialogoPueblo).
  El juego ocupa toda la pantalla y la información de la partida está en un panel desplegable.
-->
<script setup>
import RelojDelDia from '@/components/RelojDelDia.vue';
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import PhaserCanvas from '@/components/PhaserCanvas.vue';
import DialogoPueblo from '@/components/DialogoPueblo.vue';
import VotacionUI from '@/components/VotacionUI.vue';
import ChatPanel from '@/components/ChatPanel.vue';
import { useChatStore } from '@/stores/chat';
import { useRealtime } from '@/composables/useRealtime.js';
import { useVoice } from '@/composables/useVoice.js';
import { useUserStore } from '@/stores/user';
import { CASAS } from '@/game/constantes.js';
import PanelLobos from '@/components/PanelLobos.vue';

// Mi nombre, guardado en el login
const usuario = useUserStore();
let miNombre = usuario.nom;
if (miNombre === '') {
  miNombre = 'Anónimo';   // si se entra en la página sin pasar por el login
}

// Conexión con el servidor
const {
  estadoRed, miId, miCasa, miPersonaje, miRol, esDeNoche, jugadoresRemotos, tiempo,
  votosDeLosLobos, amanecer, estoyMuerto,
  conectar, enviarMovimiento, pedirCambioDeMomento, votarComoLobo, morirParaProbar, desconectar,
  estadoRed, miCasa, miPersonaje, miRol, esDeNoche, companerosLobo, jugadoresRemotos,
  tiempo, conectar, enviarMovimiento, pedirCambioDeMomento, desconectar, enviarMensaje,
  miId,
} = useRealtime();
const { actualizarPosicionLocal } = useVoice(miId, jugadoresRemotos);

// Texto del cartel grande que sale al cambiar de fase (null = no se ve)
const cartel = ref(null);
let temporizadorDelCartel = null;

// Enseña el cartel 2 segundos y luego lo quita
function mostrarCartel(texto) {
  cartel.value = texto;
  clearTimeout(temporizadorDelCartel);
  temporizadorDelCartel = setTimeout(() => {
    cartel.value = null;
  }, 2000);
}

// Cada vez que llega un tiempo nuevo (una vez por segundo)
watch(tiempo, (nuevo, anterior) => {
  // Se lo pasamos a Phaser para que oscurezca el pueblo
  lienzo.value.ponerTiempo(nuevo);

  // Cartel solo si acaba de hacerse de noche. El del amanecer sale con el mensaje "amanecer".
  if (anterior === null || nuevo.esDeNoche === anterior.esDeNoche) {
    return;
  }
  if (nuevo.esDeNoche) {
    mostrarCartel('Cae la noche');
  }
});

// Ha acabado la noche: cartel con el día y con quién ha muerto
watch(amanecer, (datos) => {
  let texto = 'Amanece · Día ' + tiempo.value.dia + '\n';
  if (datos.muerto === null) {
    texto = texto + 'Esta noche no ha muerto nadie';
  } else if (datos.muerto.id === miId.value) {
    texto = texto + 'Los lobos te han matado';
  } else {
    texto = texto + datos.muerto.nom + ' ha muerto esta noche';
  }
  mostrarCartel(texto);
});

// Me han matado: Phaser me convierte en fantasma
watch(estoyMuerto, (muerto) => {
  if (muerto) {
    lienzo.value.avisarQueEstoyMuerto();
  }
});

// El panel de la manada solo lo ven los lobos vivos, de noche
const verPanelDeLobos = computed(() => {
  if (!esDeNoche.value || estoyMuerto.value || votosDeLosLobos.value === null) {
    return false;
  }
  return miRol.value !== null && miRol.value.rol === 'lobo';
});

// Datos que manda Phaser para mostrarlos en pantalla
const lienzo = ref(null);        // el componente PhaserCanvas
const zona = ref('exterior');
const forma = ref('aldeano');
const aviso = ref(null);         // texto del aviso de la tecla E, o null
const dialogo = ref(null);       // ventana abierta, o null
const mostrarRol = ref(false);
let temporizadorRol = null;

// Panel de información de la derecha
const panelAbierto = ref(false);

// Textos y números para el panel
const momentoDelDia = computed(() => {
  if (esDeNoche.value) {
    return 'Noche';
  }
  return 'Día';
});

const nombreDeMiRol = computed(() => {
  if (miRol.value === null) {
    return 'Esperando asignación';
  }
  return miRol.value.rol === 'lobo' ? 'Licántropo' : 'Persona';
});

watch(miRol, (rol) => {
  if (temporizadorRol) clearTimeout(temporizadorRol);
  mostrarRol.value = Boolean(rol);
  if (rol) {
    temporizadorRol = setTimeout(() => {
      mostrarRol.value = false;
      temporizadorRol = null;
    }, 2000);
  }
});

const miEstado = computed(() => {
  if (estoyMuerto.value) {
    return 'Muerto (fantasma)';
  }
  return 'Vivo';
});

const nombreDeMiCasa = computed(() => {
  if (miCasa.value === null) {
    return '-';
  }
  return miCasa.value + ' (' + CASAS[miCasa.value] + ')';
});

const numeroDeJugadores = computed(() => {
  return Object.keys(jugadoresRemotos.value).length + 1;   // los demás y yo
});

function abrirOCerrarPanel(evento) {
  panelAbierto.value = !panelAbierto.value;
  // Se quita el foco del botón para que el Enter del juego no lo vuelva a pulsar
  evento.currentTarget.blur();
}

// Phaser ha cargado el mapa: me conecto al servidor
function alEstarLaEscenaLista() {
  conectar();
}

// El servidor me ha dado casa: Phaser crea mi jugador
watch([miCasa, miPersonaje], ([casa, personaje]) => {
  if (casa !== null && personaje !== null) {
    lienzo.value.ponerMiCasa(casa, miNombre, personaje);
  }
});

// El servidor me ha dicho mi rol: se lo paso a Phaser
watch(miRol, (datos) => {
  if (datos !== null) {
    lienzo.value.ponerMiRol(datos);
  }
});

// El servidor dice si es de día o de noche: se lo paso a Phaser
watch(esDeNoche, (noche) => {
  // Si se hace de noche con la ventana abierta, se cierra
  if (dialogo.value !== null) {
    alCerrarDialogo();
  }
  lienzo.value.ponerMomento(noche);
});

// Ha cambiado la lista de los demás: se la paso a Phaser
watch(jugadoresRemotos, (jugadores) => {
  lienzo.value.enviarJugadores(jugadores);
});

// Solo los licántropos reciben del servidor los IDs de sus compañeros
watch(companerosLobo, (ids) => {
  lienzo.value.enviarCompanerosLobo(ids);
});

// Me he movido: lo envío al servidor
function alMoverme(estado) {
  actualizarPosicionLocal(estado.x, estado.y);
  enviarMovimiento(estado);
}

function alAbrirDialogo(datos) {
  dialogo.value = datos;
}

function alCerrarDialogo() {
  dialogo.value = null;
  lienzo.value.avisarDialogoCerrado();   // Phaser vuelve a dejar andar
}

// Si cliquem fora del xat (al mapa), treiem el focus de l'input
// perquè les tecles WASD tornin a moure el personatge.
function soltarFoco(event) {
  if (event.target.closest('.xat')) return;
  document.activeElement?.blur();
}

// Al salir de la pantalla se cierra la conexión
onBeforeUnmount(() => {
  desconectar();
  if (temporizadorRol) clearTimeout(temporizadorRol);
  if (temporizadorDelCartel) clearTimeout(temporizadorDelCartel);
  useChatStore().netejar();
});
</script>

<template>
  <main class="pantalla">
    <PhaserCanvas ref="lienzo" @escena-lista="alEstarLaEscenaLista" @movimiento-local="alMoverme"
      @cambio-zona="zona = $event" @pedir-cambio-noche="pedirCambioDeMomento" @cambio-forma="forma = $event"
      @aviso-cercano="aviso = $event" @abrir-dialogo="alAbrirDialogo" @votar-lobo="votarComoLobo"
      @pedir-morir="morirParaProbar" />
  <main class="pantalla" @mousedown="soltarFoco">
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

    <div
      v-if="mostrarRol"
      class="revelacion-rol"
      :class="{ 'rol-lobo': miRol?.rol === 'lobo' }"
      role="status"
      aria-live="polite"
    >
      <img src="/assets/pueblo/ui/panel_rol.jpg" alt="" />
      <div class="texto-rol">
        <span>Tu rol es</span>
        <strong>{{ miRol?.rol === 'lobo' ? 'LICÁNTROPO' : 'PERSONA' }}</strong>
      </div>
    </div>

    <RelojDelDia v-if="tiempo" :tiempo="tiempo" />
    <PanelLobos v-if="verPanelDeLobos" :votos="votosDeLosLobos" :mi-id="miId" @abstenerse="votarComoLobo(null)" />
    <p v-if="cartel" class="cartel">{{ cartel }}</p>
    <p v-if="aviso && !dialogo" class="aviso">[E] {{ aviso }}</p>
    <DialogoPueblo v-if="dialogo" :dialogo="dialogo" @cerrar="alCerrarDialogo" />
    <VotacionUI />
      <ChatPanel @enviar="enviarMensaje" />

    <!-- Botón para abrir y cerrar el panel -->
    <button type="button" class="boton-panel" :class="{ 'con-panel': panelAbierto }" @click="abrirOCerrarPanel">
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
        <p><strong>Estado:</strong> {{ miEstado }}</p>
        <p><strong>Forma:</strong> {{ forma }}</p>
      </section>

      <section>
        <h2>Partida</h2>
        <p><strong>Momento:</strong> {{ momentoDelDia }}</p>
        <p><strong>Red:</strong> {{ estadoRed }}</p>
      </section>

      <section>
        <h2>Jugadores ({{ numeroDeJugadores }})</h2>
        <ul>
          <li>{{ miNombre }} (tú)</li>
          <li v-for="jugador in jugadoresRemotos" :key="jugador.id">
            {{ jugador.nom }} · casa {{ jugador.casa }}
          </li>
        </ul>
      </section>

      <section>
        <h2>Controles</h2>
        <p class="controles">
          WASD / flechas: andar<br />
          E: usar el tablón o el pozo<br />
          E de noche, siendo lobo, en una puerta: atacar<br />
          N: pasar ya a la siguiente fase (para probar)<br />
          M: morir y ser fantasma (para probar)<br />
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

.revelacion-rol {
  position: absolute;
  top: 16px;
  left: 50%;
  z-index: 3;
  width: min(520px, calc(100% - 32px));
  aspect-ratio: 2000 / 640;
  transform: translateX(-50%);
  animation: aparecer-rol 180ms ease-out;
}

.revelacion-rol img {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}

.texto-rol {
  position: absolute;
  inset: 20% 8%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #382315;
  font-family: 'Pixelify Sans', monospace;
  text-align: center;
  text-shadow: 1px 1px #fff0cf;
}

.texto-rol span {
  font-size: clamp(14px, 2.5vw, 18px);
}

.texto-rol strong {
  font-size: clamp(21px, 4vw, 32px);
  letter-spacing: 0.06em;
}

.rol-lobo .texto-rol strong {
  color: #8e2525;
}

@keyframes aparecer-rol {
  from {
    opacity: 0;
    transform: translate(-50%, -8px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

/* Botón pegado al borde derecho. Cuando el panel está abierto se mueve a su izquierda. */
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

/* Panel escondido fuera de la pantalla, a la derecha */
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

/* Panel abierto: vuelve a su sitio */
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

/* Cartel de pergamino en el centro de la pantalla */
.cartel {
  position: absolute;
  top: 40%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
  margin: 0;
  padding: 14px 28px;
  background: #f2e6c8;
  color: #4a2e1c;
  border: 4px solid #4a2e1c;
  border-radius: 6px;
  font-family: 'Pixelify Sans', sans-serif;
  font-size: 26px;
  pointer-events: none;
  text-align: center;
  white-space: pre-line;
  /* le dice al navegador que respete el salto de linea ('\n') */
}
</style>