<!--
  Componente que conecta Vue con Phaser.
  Crea el juego, pasa a Vue los mensajes de Phaser y ofrece funciones para enviar mensajes a Phaser.
-->

<script setup>
import {
    ref,
    onMounted,
    onBeforeUnmount
} from 'vue';
import * as Phaser from 'phaser';
import {
    PuebloScene
} from '@/game/PuebloScene.js';
import {
    EVENTOS
} from '@/game/eventos.js';
import { useUserStore } from '@/stores/user';

// Eventos que este componente envía a PlazaView.vue
const emit = defineEmits([
    'pedirMorir',
    'escenaLista',
    'movimientoLocal',
    'posicionLocal',
    'cambioZona',
    'pedirCambioNoche',
    'cambioForma',
    'avisoCercano',
    'abrirDialogo',
    'mirarPozo',
    'votarLobo',
]);

const contenedor = ref(null); // div donde Phaser pone el canvas
let game = null;
const user = useUserStore();

onMounted(() => {
    game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: contenedor.value,
        pixelArt: true, // los píxeles no se difuminan
        backgroundColor: '#1b2238',
        scale: {
            mode: Phaser.Scale.RESIZE, // el canvas ocupa todo el div y cambia con la ventana
            width: '100%',
            height: '100%',
        },
        physics: {
            default: 'arcade',
            arcade: {
                debug: false, // con true se ven las cajas de choque
                fixedStep: false, // la física avanza en cada imagen de la pantalla, así no da tirones
            },
        },
        scene: [PuebloScene],
        callbacks: {
            // preBoot se ejecuta antes de la escena, así no se pierde ningún mensaje
            preBoot(juego) {
                // La escena lo lee para activar las teclas de tester (N y M)
                juego.registry.set('esTester', user.esTester);
                juego.events.on(EVENTOS.ESCENA_LISTA, () => {
                    emit('escenaLista');
                });
                juego.events.on(EVENTOS.MOVIMIENTO_LOCAL, (estado) => {
                    emit('movimientoLocal', estado);
                });
                juego.events.on(EVENTOS.POSICION_LOCAL, (posicion) => {
                    emit('posicionLocal', posicion);
                });
                juego.events.on(EVENTOS.CAMBIO_ZONA, (zona) => {
                    emit('cambioZona', zona);
                });
                juego.events.on(EVENTOS.PEDIR_CAMBIO_NOCHE, () => {
                    emit('pedirCambioNoche');
                });
                juego.events.on(EVENTOS.PEDIR_MORIR, () => {
                    emit('pedirMorir');
                });
                juego.events.on(EVENTOS.CAMBIO_FORMA, (forma) => {
                    emit('cambioForma', forma);
                });
                juego.events.on(EVENTOS.AVISO_CERCANO, (texto) => {
                    emit('avisoCercano', texto);
                });
                juego.events.on(EVENTOS.ABRIR_DIALOGO, (dialogo) => {
                    emit('abrirDialogo', dialogo);
                });
                juego.events.on(EVENTOS.MIRAR_POZO, () => {
                    emit('mirarPozo');
                });
                juego.events.on(EVENTOS.VOTAR_LOBO, (victimaId) => {
                    emit('votarLobo', victimaId);
                });
            },
        },
    });

    // En desarrollo, el juego se puede consultar desde la consola del navegador con "juego"
    if (
        import.meta.env.DEV) {
        window.juego = game;
    }
});

// Al salir de la página se destruye el juego
onBeforeUnmount(() => {
    if (game !== null) {
        game.destroy(true);
        game = null;
    }
});

// Funciones que PlazaView.vue puede llamar para enviar mensajes a Phaser
function ponerMiCasa(casa, nom, personaje) {
    game.events.emit(EVENTOS.MI_CASA, {
        casa: casa,
        nom: nom,
        personaje: personaje
    });
}

function enviarJugadores(jugadores) {
    game.events.emit(EVENTOS.JUGADORES_REMOTOS, jugadores);
}

// Otro jugador se ha movido: solo se actualiza ese jugador
function moverJugador(jugador) {
    game?.events.emit(EVENTOS.JUGADOR_REMOTO_MOVIDO, jugador);
}

function enviarCompanerosLobo(ids) {
    game.events.emit(EVENTOS.COMPANEROS_LOBO, ids);
}

function ponerMiRol(datos) {
    game.events.emit(EVENTOS.MI_ROL, datos);
}

function ponerMomento(esDeNoche) {
    game.events.emit(EVENTOS.MOMENTO, {
        esDeNoche: esDeNoche
    });
}

function avisarDialogoCerrado() {
    game.events.emit(EVENTOS.DIALOGO_CERRADO);
}

// Los lobos me han matado: Phaser me convierte en fantasma
function avisarQueEstoyMuerto() {
    game.events.emit(EVENTOS.ESTOY_MUERTO);
}

// Pasa a la escena el tiempo que manda el servidor: { segundos, duracion, esDeNoche, dia }
function ponerTiempo(datos) {
    game.events.emit(EVENTOS.TIEMPO, datos);
}

function posicionInicialDeCasa(casa) {
    if (!Number.isInteger(casa)) return null;
    const escena = game?.scene?.getScene('PuebloScene');
    const punto = escena?.mapa?.spawnDeCasa(casa);
    if (!Number.isFinite(punto?.x) || !Number.isFinite(punto?.y)) return null;
    return { x: punto.x, y: punto.y };
}

defineExpose({
    ponerMiCasa,
    enviarJugadores,
    moverJugador,
    enviarCompanerosLobo,
    ponerMiRol,
    ponerMomento,
    avisarDialogoCerrado,
    ponerTiempo,
    avisarQueEstoyMuerto,
    posicionInicialDeCasa,
});
</script>

<template>
    <div ref="contenedor" class="lienzo"></div>
</template>

<style scoped>
.lienzo {
    width: 100%;
    height: 100%;
}
</style>
