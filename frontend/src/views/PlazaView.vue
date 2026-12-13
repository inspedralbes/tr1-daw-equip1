<!--
  Pantalla del juego. Une el juego (PhaserCanvas), la conexión con el servidor (useRealtime)
  y la ventana del tablón y del pozo (DialogoPueblo).
  El juego ocupa toda la pantalla y la información de la partida está en un panel desplegable.
-->
<script setup>
import RelojDelDia from "@/components/RelojDelDia.vue";
import { ref, computed, watch, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import PhaserCanvas from "@/components/PhaserCanvas.vue";
import DialogoPueblo from "@/components/DialogoPueblo.vue";
import VotacionUI from "@/components/VotacionUI.vue";
import ChatPanel from "@/components/ChatPanel.vue";
import VideosDebate from "@/components/VideosDebate.vue";
import { useChatStore } from "@/stores/chat";
import { usePartidasStore } from "@/stores/partidas";
import { useRealtime } from "@/composables/useRealtime.js";
import { useVoice } from "@/composables/useVoice.js";
import { useUserStore } from "@/stores/user";
import PanelLobos from "@/components/PanelLobos.vue";
import { CASAS } from "@/game/constantes.js";
import { dialogoPozoEnSilencio, dialogoPozoDeOtro, dialogoPozoConPista } from '@/game/textos.js';

// Mi nombre, guardado en el login
const usuario = useUserStore();
let miNombre = usuario.nom;
if (miNombre === "") {
  miNombre = "Anònim"; // si s'entra a la pàgina sense passar pel login
}

// Conexión con el servidor
const {
  estadoRed,
  errorEntrada,
  miId,
  miCasa,
  miPersonaje,
  miRol,
  esDeNoche,
  companerosLobo,
  jugadoresRemotos,
  tiempo,
  votosDeLosLobos,
  amanecer,
  estoyMuerto,
  finDePartida,
  pozo,
  mirarElPozo,
  conectar,
  enviarMovimiento,
  pedirCambioDeMomento,
  votarComoLobo,
  morirParaProbar,
  desconectar,
  enviarMensaje,
} = useRealtime();
const {
  actualizarPosicionLocal,
  diagnostico,
  errorVoz,
  errorCamara,
  conexionesActivas,
  vocesRecibidas,
  videoVisible,
  videoLocal,
  videosRemotos,
  hablando,
} = useVoice(
  miId,
  jugadoresRemotos,
  esDeNoche,
  (casa) => lienzo.value?.posicionInicialDeCasa(casa) ?? null,
  estoyMuerto,
);
if (import.meta.env.DEV) {
  window.diagnostico = diagnostico;
}
const router = useRouter();
const partidasStore = usePartidasStore();
const dialogoAbandono = ref(null);

// Fin de la partida: título grande según quién ha ganado
const tituloDelFinal = computed(() => {
  if (finDePartida.value.ganador === "lobos") {
    return "Guanyen els llops";
  }
  return "Guanyen els vilatans";
});

// ¿He ganado yo? Gano si mi bando es el que ha ganado (aunque esté muerto)
const heGanado = computed(() => {
  let miBando = "aldeanos";
  if (miRol.value !== null && miRol.value.rol === "lobo") {
    miBando = "lobos";
  }
  return miBando === finDePartida.value.ganador;
});

// Botón del final: vuelvo a la lista de salas (al salir de esta pantalla se cierra la conexión)
function volverALasSalas() {
  router.push("/salas");
}

function solicitarAbandono() {
  dialogoAbandono.value.showModal();
}

function cancelarAbandono() {
  dialogoAbandono.value?.close();
}

function confirmarAbandono() {
  cancelarAbandono();
  partidasStore.abandonar();
  router.push("/salas");
}

// Texto del cartel grande que sale al cambiar de fase (null = no se ve)
const cartel = ref(null);
let temporizadorDelCartel = null;

// Enseña el cartel 3 segundos y luego lo quita
function mostrarCartel(texto) {
  cartel.value = texto;
  clearTimeout(temporizadorDelCartel);
  temporizadorDelCartel = setTimeout(() => {
    cartel.value = null;
  }, 3000);
}

// Ullals que surten un moment quan un llop ataca



// El llop vota una víctima (si vota null s'absté, i llavors no hi ha ullals)


// Cada vez que llega un tiempo nuevo (una vez por segundo)
watch(tiempo, (nuevo, anterior) => {
  // Se lo pasamos a Phaser para que oscurezca el pueblo
  lienzo.value.ponerTiempo(nuevo);

  // Cartel solo si acaba de hacerse de noche. El del amanecer sale con el mensaje "amanecer".
  if (anterior === null || nuevo.esDeNoche === anterior.esDeNoche) {
    return;
  }
  if (nuevo.esDeNoche) {
    mostrarCartel("Cau la nit");
  }
});

// Ha acabado la noche: cartel con el día y con quién ha muerto
watch(amanecer, (datos) => {
  if (datos.porVotacion) {
    return;
  }
  let texto = 'Es fa de dia · Dia ' + tiempo.value.dia + '\n';

  if (datos.muerto === null) {
    texto = texto + "Aquesta nit no ha mort ningú";
  } else if (datos.muerto.id === miId.value) {
    texto = texto + "Els llops t'han matat";
  } else {
    texto = texto + datos.muerto.nom + " ha mort aquesta nit";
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
  return miRol.value !== null && miRol.value.rol === "lobo";
});

// Datos que manda Phaser para mostrarlos en pantalla
const lienzo = ref(null); // el componente PhaserCanvas
const zona = ref("exterior");
const forma = ref("aldeano");
const aviso = ref(null); // texto del aviso de la tecla E, o null
const dialogo = ref(null); // ventana abierta, o null
const mostrarRol = ref(false);
let temporizadorRol = null;

const zonaEnCatalan = computed(() => {
  if (zona.value === "plaza") {
    return "Plaça";
  }
  if (zona.value.startsWith("casa_personaje")) {
    return zona.value.replace("casa_personaje", "Casa del personatge ");
  }
  return zona.value === "exterior" ? "Exterior" : zona.value;
});

const formaEnCatalan = computed(() => {
  if (forma.value === "aldeano") return "Vilatà";
  if (forma.value === "lobo") return "Llop";
  if (forma.value === "fantasma") return "Fantasma";
  return forma.value;
});

// Panel de información de la derecha
const panelAbierto = ref(false);

// Textos y números para el panel
const momentoDelDia = computed(() => {
  if (esDeNoche.value) {
    return "Nit";
  }
  return "Dia";
});

const nombreDeMiRol = computed(() => {
  if (miRol.value === null) {
    return "Esperant el rol";
  }
  return miRol.value.rol === "lobo" ? "Llop" : "Vilatà";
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
    return "Mort (fantasma)";
  }
  return "Viu";
});

const nombreDeMiCasa = computed(() => {
  if (miCasa.value === null) {
    return "-";
  }
  return miCasa.value + " (" + CASAS[miCasa.value].replace("personaje", "Personatge ") + ")";
});

const numeroDeJugadores = computed(() => {
  return Object.keys(jugadoresRemotos.value).length + 1; // los demás y yo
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

// Quién está hablando (yo incluido): Phaser ilumina su altavoz
watch(hablando, (ids) => {
  lienzo.value?.enviarHablando(ids);
});

// Me he movido: lo envío al servidor
function alMoverme(estado) {
  enviarMovimiento(estado);
}

function alActualizarPosicionLocal(posicion) {
  actualizarPosicionLocal(posicion.x, posicion.y);
}

function alAbrirDialogo(datos) {
  dialogo.value = datos;
}

// Me he asomado al pozo
function alMirarElPozo() {
  // Todavía no ha pasado ninguna noche
  if (pozo.value === null) {
    dialogo.value = dialogoPozoEnSilencio();
    return;
  }
  // Hoy el pozo le habla a otra persona
  if (pozo.value.elegido.id !== miId.value) {
    dialogo.value = dialogoPozoDeOtro(pozo.value.elegido.nom);
    return;
  }
  // Me toca a mí: le pido mi pista al servidor
  mirarElPozo((respuesta) => {
    if (respuesta.pista === null) {
      dialogo.value = dialogoPozoEnSilencio();
    } else {
      dialogo.value = dialogoPozoConPista(respuesta.dia, respuesta.pista);
    }
  });
}

// Texto del panel: a quién le habla hoy el pozo
const textoDelPozo = computed(() => {
  if (pozo.value === null) {
    return 'En silenci';
  }
  if (pozo.value.elegido.id === miId.value) {
    return 'Avui et parla a tu!';
  }
  return 'Avui parla amb ' + pozo.value.elegido.nom;
});

function alCerrarDialogo() {
  dialogo.value = null;
  lienzo.value.avisarDialogoCerrado(); // Phaser vuelve a dejar andar
}

// Si cliquem fora del xat (al mapa), treiem el focus de l'input
// perquè les tecles WASD tornin a moure el personatge.
function soltarFoco(event) {
  if (event.target.closest(".xat")) return;
  if (!event.target.closest(".lienzo")) return;
  document.activeElement?.blur();
}

// Al salir de la pantalla se cierra la conexión
onBeforeUnmount(() => {
  if (import.meta.env.DEV && window.diagnostico === diagnostico) {
    delete window.diagnostico;
  }
  desconectar();
  if (temporizadorRol) clearTimeout(temporizadorRol);
  if (temporizadorDelCartel) clearTimeout(temporizadorDelCartel);
  useChatStore().netejar();
});
</script>

<template>
  <main class="pantalla" @mousedown="soltarFoco">
    <PhaserCanvas ref="lienzo" @escena-lista="alEstarLaEscenaLista" @movimiento-local="alMoverme"
      @posicion-local="alActualizarPosicionLocal"
      @cambio-zona="zona = $event" @pedir-cambio-noche="pedirCambioDeMomento" @cambio-forma="forma = $event"
      @aviso-cercano="aviso = $event" @abrir-dialogo="alAbrirDialogo" @votar-lobo="votarComoLobo"
      @mirar-pozo="alMirarElPozo" @pedir-morir="morirParaProbar" />

    <div v-if="errorEntrada" class="error-partida" role="alert">
      <div class="error-partida-caja">
        <h2>Partida no disponible</h2>
        <p>{{ errorEntrada }}</p>
        <button type="button" autofocus @click="volverALasSalas">Torna a les partides</button>
      </div>
    </div>

    <div v-if="mostrarRol" class="revelacion-rol" :class="{ 'rol-lobo': miRol?.rol === 'lobo' }" role="status"
      aria-live="polite">
      <img src="/assets/pueblo/ui/panel_rol.jpg" alt="" />
      <div class="texto-rol">
        <span>El teu rol és</span>
        <strong>{{ miRol?.rol === "lobo" ? "LLOP" : "VILATÀ" }}</strong>
      </div>
    </div>

    <RelojDelDia v-if="tiempo" :tiempo="tiempo" />
    <PanelLobos v-if="verPanelDeLobos" :votos="votosDeLosLobos" :mi-id="miId" @abstenerse="votarComoLobo(null)" />
    <p v-if="cartel" class="cartel">{{ cartel }}</p>

    <!-- Fin de la partida: tapa todo el juego. La clase cambia los colores según quién gana -->
    <div v-if="finDePartida" class="fin-partida" :class="'gana-' + finDePartida.ganador">
      <div class="fin-caja">
        <!-- Sol si gana el pueblo, luna si ganan los lobos (los colores del reloj) -->
        <div class="astro"></div>

        <h2>{{ tituloDelFinal }}</h2>
        <p v-if="heGanado" class="mi-resultado ganado">Has guanyat!</p>
        <p v-else class="mi-resultado perdido">Has perdut</p>

        <div v-if="finDePartida.lobos.length > 0" class="lobos">
          <p>Els llops eren</p>
          <div class="fila-lobos">
            <div v-for="nombre in finDePartida.lobos" :key="nombre" class="lobo">
              <div class="sprite-lobo"></div>
              <span>{{ nombre }}</span>
            </div>
          </div>
        </div>

        <button type="button" @click="volverALasSalas">Torna a les partides</button>
      </div>
    </div>
    <p v-if="aviso && !dialogo" class="aviso">
    <img v-if="aviso.startsWith('Ataca')" src="@/assets/icons/colmillos.svg" alt="" class="icona-aviso" />
      [E] {{ aviso }}
    </p>
    <DialogoPueblo v-if="dialogo" :dialogo="dialogo" @cerrar="alCerrarDialogo" />
    <VotacionUI />
        <VideosDebate
      v-if="videoVisible"
      :video-local="videoLocal"
      :videos-remotos="videosRemotos"
      :jugadores="jugadoresRemotos"
    />
        <p v-if="errorVoz" class="error-voz" role="alert">{{ errorVoz }}</p>
        <p v-if="errorCamara" class="error-camara" role="alert">{{ errorCamara }}</p>
    <ChatPanel :estoy-muerto="estoyMuerto" @enviar="enviarMensaje" />

    <!-- Aviso de modo tester y sus teclas (solo para quien ha entrado como tester) -->
    <p v-if="usuario.esTester" class="badge-tester" :class="{ 'con-panel': panelAbierto }">
      <strong>MODE DE PROVA</strong>
      <span>N: fase · M: morir · V: votació</span>
    </p>

    <!-- Botón para abrir y cerrar el panel -->
    <button type="button" class="boton-panel" :class="{ 'con-panel': panelAbierto }" @click="abrirOCerrarPanel">
      <span v-if="panelAbierto">Tanca ▶</span>
      <span v-else>◀ Partida</span>
    </button>

    <!-- Panel con la información de la partida -->
    <aside class="panel" :class="{ abierto: panelAbierto }">
      <h1>El poble dorm</h1>

      <section>
        <h2>Tu</h2>
        <p><strong>Nom:</strong> {{ miNombre }}</p>
        <p><strong>Casa:</strong> {{ nombreDeMiCasa }}</p>
        <p><strong>Zona:</strong> {{ zonaEnCatalan }}</p>
        <p><strong>Rol:</strong> {{ nombreDeMiRol }}</p>
        <p><strong>Estat:</strong> {{ miEstado }}</p>
        <p><strong>Forma:</strong> {{ formaEnCatalan }}</p>
      </section>

      <section>
        <h2>Partida</h2>
        <p><strong>Moment:</strong> {{ momentoDelDia }}</p>
        <p><strong>Pou:</strong> {{ textoDelPozo }}</p>
        <p><strong>Xarxa:</strong> {{ estadoRed }}</p>
        <p><strong>Veu:</strong> {{ conexionesActivas }} connexions · {{ vocesRecibidas }} pistes rebudes</p>
      </section>

      <section>
        <h2>Jugadors ({{ numeroDeJugadores }})</h2>
        <ul>
          <li>{{ miNombre }} (tu)</li>
          <li v-for="jugador in jugadoresRemotos" :key="jugador.id">
            {{ jugador.nom }} · casa {{ jugador.casa }}
          </li>
        </ul>
      </section>

      <section>
        <h2>Controls</h2>
        <p class="controles">
          WASD / fletxes: caminar<br />
          E: fer servir el tauler o el pou<br />
          E de nit, com a llop, al costat d'un llit: atacar<br />
          De nit: els llops surten a la plaça i els vilatans dormen
        </p>
      </section>

      <button type="button" class="boton-abandonar" @click="solicitarAbandono">
      <img src="@/assets/icons/salir.svg" alt="" class="icona-pixel" />
        Abandona la partida
      </button>
    </aside>

    <dialog
      ref="dialogoAbandono"
      class="dialogo-abandono"
      aria-labelledby="titulo-dialogo-abandono"
      aria-describedby="texto-dialogo-abandono"
      @cancel.prevent="cancelarAbandono"
    >
      <p class="dialogo-abandono-eyebrow">SORTIR DE LA PARTIDA</p>
      <h2 id="titulo-dialogo-abandono">Vols abandonar la partida?</h2>
      <p id="texto-dialogo-abandono">
        Tornaràs a la llista de partides i deixaràs aquesta partida.
      </p>
      <div class="dialogo-abandono-acciones">
        <button
          type="button"
          class="dialogo-abandono-cancelar"
          autofocus
          @click="cancelarAbandono"
        >
          Continua jugant
        </button>
        <button
          type="button"
          class="dialogo-abandono-confirmar"
          @click="confirmarAbandono"
        >
          Sí, abandona-la
        </button>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
/* ===== Fin de la partida ===== */

/* Capa que tapa todo el juego y aparece poco a poco */
.fin-partida {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: aparecer-fondo 0.6s ease-out;
}

/* Fondo según quién gana: rojo sangre o azul de amanecer */
.gana-lobos {
  background: rgba(45, 6, 12, 0.85);
}

.gana-aldeanos {
  background: rgba(18, 22, 45, 0.75);
}

/* La caja del centro entra creciendo, con un pequeño rebote */
.fin-caja {
  min-width: 340px;
  padding: 0 36px 26px;
  text-align: center;
  border: 4px solid;
  border-radius: 8px;
  /* Doble borde pixelado: una línea oscura por fuera y una sombra plana debajo */
  box-shadow: 0 0 0 4px #1a1010, 0 12px 0 rgba(0, 0, 0, 0.35);
  font-family: 'Pixelify Sans', monospace;
  font-size: 18px;
  animation: entrar-caja 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
}

.gana-aldeanos .fin-caja {
  background: #f2e6c8;
  color: #2a1e14;
  border-color: #c99a2e;
}

.gana-lobos .fin-caja {
  background: #2b1416;
  color: #f2e6c8;
  border-color: #8c2a2a;
}

/* El sol o la luna: sale por encima de la caja y flota */
.astro {
  width: 64px;
  height: 64px;
  margin: -36px auto 10px;
  border-radius: 50%;
  animation: flotar 1.6s ease-in-out infinite alternate;
}

.gana-aldeanos .astro {
  background: #ffd84a;
  /* Dos anillos transparentes hacen de rayos */
  box-shadow: 0 0 0 8px rgba(255, 216, 74, 0.35), 0 0 0 16px rgba(255, 216, 74, 0.15);
}

.gana-lobos .astro {
  background: #b9bcc6;
  box-shadow: 0 0 0 8px rgba(185, 188, 198, 0.25), 0 0 0 16px rgba(185, 188, 198, 0.1);
}

.fin-caja h2 {
  margin: 10px 0 12px;
  font-family: 'Press Start 2P', monospace;
  font-size: 18px;
  line-height: 1.6;
  /* Sombra de 2 píxeles sin difuminar: queda pixelada */
  text-shadow: 2px 2px 0 rgba(0, 0, 0, 0.35);
}

.gana-aldeanos h2 {
  color: #8a5a00;
}

.gana-lobos h2 {
  color: #ff8a7a;
}

/* Etiqueta de "¡Has ganado!" o "Has perdido" */
.mi-resultado {
  display: inline-block;
  margin: 0 0 14px;
  padding: 4px 14px;
  border-radius: 4px;
  font-size: 20px;
}

.ganado {
  background: #2f7a2f;
  color: #eaf3de;
}

.perdido {
  background: #8e2525;
  color: #fcebeb;
}

.lobos p {
  margin: 4px 0;
  font-size: 15px;
  opacity: 0.85;
}

.fila-lobos {
  display: flex;
  justify-content: center;
  gap: 16px;
}

.lobo {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 15px;
}

/* El lobo de verdad: la hoja D_Idle.png tiene 4 dibujos de 48x48. Se ve al doble y se anima. */
.sprite-lobo {
  width: 96px;
  height: 96px;
  background-image: url('/assets/pueblo/personajes/lobo/D_Idle.png');
  background-size: 384px 96px;
  /* 4 dibujos x 96 px */
  image-rendering: pixelated;
  /* que no se vea borroso al agrandarlo */
  animation: lobo-quieto 0.8s steps(4) infinite;
}

/* Si gana el pueblo, los lobos salen en gris: derrotados */
.gana-aldeanos .sprite-lobo {
  filter: grayscale(1);
  opacity: 0.6;
}

.fin-caja button {
  margin-top: 16px;
  padding: 10px 16px;
  font-family: 'Press Start 2P', monospace;
  font-size: 11px;
  color: #2a1e14;
  background: #f2c14e;
  border: 3px solid #2a1e14;
  border-radius: 6px;
  box-shadow: 0 4px 0 #2a1e14;
  /* botón "gordo", como de recreativa */
  cursor: pointer;
}

/* Al pasar el ratón sube un poco; al pulsarlo se hunde */
.fin-caja button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 0 #2a1e14;
}

.fin-caja button:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #2a1e14;
}

@keyframes aparecer-fondo {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes entrar-caja {
  from {
    transform: scale(0.6);
    opacity: 0;
  }

  to {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes flotar {
  from {
    transform: translateY(0);
  }

  to {
    transform: translateY(-6px);
  }
}

/* Recorre los 4 dibujos de la hoja: de 0 a -384 px en 4 saltos */
@keyframes lobo-quieto {
  to {
    background-position: -384px 0;
  }
}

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

.error-partida {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(15, 17, 26, 0.82);
}

.error-partida-caja {
  box-sizing: border-box;
  width: min(440px, 100%);
  padding: 26px;
  border: 4px solid #8e2525;
  background: #f2e6c8;
  box-shadow: 0 0 0 4px #1a1010, 0 12px 0 rgba(0, 0, 0, 0.35);
  color: #2a1e14;
  font-family: "Pixelify Sans", monospace;
  text-align: center;
}

.error-partida-caja h2 {
  margin: 0 0 12px;
  color: #8e2525;
  font-family: "Press Start 2P", monospace;
  font-size: 15px;
  line-height: 1.6;
}

.error-partida-caja p {
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
}

.error-partida-caja button {
  min-height: 44px;
  margin-top: 24px;
  padding: 9px 14px;
  border: 3px solid #2a1e14;
  background: #8e2525;
  box-shadow: 0 4px 0 #2a1e14;
  color: #f2e6c8;
  cursor: pointer;
  font: inherit;
}

.error-partida-caja button:focus-visible {
  outline: 3px solid #c99a2e;
  outline-offset: 3px;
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
  display: flex;
  align-items: center;
  gap: 8px;
}

.aviso .icona-aviso {
  width: 24px;
  height: auto;
  flex-shrink: 0;
  image-rendering: pixelated;
}

.error-voz,
.error-camara {
  position: absolute;
  top: 72px;
  right: 180px;
  z-index: 21;
  max-width: min(360px, calc(100% - 24px));
  margin: 0;
  padding: 6px 12px;
  background: #8e2525;
  color: #fcebeb;
  border: 2px solid #2a1e14;
  border-radius: 4px;
  font-family: monospace;
  font-size: 13px;
}

.error-camara {
  top: 108px;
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
  font-family: "Pixelify Sans", monospace;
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
/* Abajo a la derecha: la única esquina libre del HUD */
.badge-tester {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  margin: 0;
  padding: 6px 10px;
  border: 3px solid #1b213b;
  background: #bf2a23;
  box-shadow: 0 3px 0 #1b213b;
  color: #f7f5ec;
  pointer-events: none; /* no tapa clics del juego */
  transition: right 0.3s;
}

.badge-tester strong {
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 10px;
  letter-spacing: 1px;
}

.badge-tester span {
  font-family: 'Pixelify Sans', 'Courier New', monospace;
  font-size: 13px;
}

/* Con el panel de la partida abierto (300px) se aparta, como el botón del panel */
.badge-tester.con-panel {
  right: 312px;
}

.boton-panel {
  position: absolute;
  top: 16px;
  right: 0;
  z-index: 2;
  padding: 8px 14px;
  font-family: "Pixelify Sans", monospace;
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
  font-family: "Pixelify Sans", monospace;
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

.boton-abandonar {
  width: 100%;
  margin-top: 20px;
  padding: 10px 12px;
  border: 3px solid #2a1e14;
  background: #8e2525;
  box-shadow: 0 4px 0 #2a1e14;
  color: #fcebeb;
  cursor: pointer;
  font: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;
}

.boton-abandonar .icona-pixel {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  image-rendering: pixelated;
}

.boton-abandonar:hover {
  filter: brightness(1.1);
}

.boton-abandonar:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 #2a1e14;
}

.boton-abandonar:focus-visible {
  outline: 3px solid #c99a2e;
  outline-offset: 3px;
}

.dialogo-abandono {
  box-sizing: border-box;
  width: min(440px, calc(100vw - 32px));
  padding: 26px;
  border: 4px solid #4a2e1c;
  background: #f2e6c8;
  box-shadow: 0 0 0 4px #1a1010, 0 12px 0 rgba(0, 0, 0, 0.35);
  color: #2a1e14;
  font-family: "Pixelify Sans", monospace;
}

.dialogo-abandono::backdrop {
  background: rgba(15, 17, 26, 0.78);
  backdrop-filter: blur(2px);
}

.dialogo-abandono-eyebrow {
  margin: 0 0 10px;
  color: #7a3b1e;
  font-family: "Press Start 2P", monospace;
  font-size: 9px;
}

.dialogo-abandono h2 {
  margin: 0 0 12px;
  font-family: "Press Start 2P", monospace;
  font-size: 16px;
  line-height: 1.6;
}

.dialogo-abandono > p:not(.dialogo-abandono-eyebrow) {
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
}

.dialogo-abandono-acciones {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

.dialogo-abandono-acciones button {
  min-height: 44px;
  padding: 9px 12px;
  border: 3px solid #2a1e14;
  box-shadow: 0 4px 0 #2a1e14;
  color: #f2e6c8;
  cursor: pointer;
  font: inherit;
  font-weight: 600;
}

.dialogo-abandono-acciones button:hover {
  filter: brightness(1.12);
  transform: translateY(-2px);
  box-shadow: 0 6px 0 #2a1e14;
}

.dialogo-abandono-acciones button:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 #2a1e14;
}

.dialogo-abandono-acciones button:focus-visible {
  outline: 3px solid #c99a2e;
  outline-offset: 3px;
}

.dialogo-abandono-cancelar {
  background: #4c8237;
}

.dialogo-abandono-confirmar {
  background: #8e2525;
}

.controles {
  color: #5a4a3a;
}

@media (max-width: 480px) {
  .dialogo-abandono-acciones {
    display: grid;
  }

  .dialogo-abandono-acciones button {
    width: 100%;
  }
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
  font-family: "Pixelify Sans", sans-serif;
  font-size: 26px;
  pointer-events: none;
  text-align: center;
  white-space: pre-line;
  /* le dice al navegador que respete el salto de linea ('\n') */
}
</style>
