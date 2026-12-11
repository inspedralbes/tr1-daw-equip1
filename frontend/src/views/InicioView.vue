<script setup>
import { useRouter } from 'vue-router'
import FondoPueblo from '@/components/FondoPueblo.vue'

const router = useRouter()

// El botón "Jugar" lleva al login. Ese primer clic también
// desbloquea la música del menú (ver App.vue).
const empezar = () => router.push({ name: 'login' })
</script>

<template>
  <main class="inicio">
    <FondoPueblo />
    <header class="inicio-titulo">
      <p class="inicio-eyebrow">UN JOC DE LLOPS I VILATANS</p>
      <h1>The Village</h1>
      <p class="inicio-lema">Quan cau la nit, ningú és qui sembla.</p>
    </header>

    <button class="inicio-boton" type="button" @click="empezar">Jugar</button>

    <p class="inicio-pie">TR1 · DAW · Equip 1</p>
  </main>
</template>

<style scoped>
.inicio {
  --ink: #1b213b;
  --forest: #4c8237;
  --brick: #bf2a23;
  --sand: #d6aa69;
  --cream: #f7f5ec;

  position: fixed;
  inset: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 56px;
  padding: 28px 20px;
  color: var(--cream);
  font-family: 'Pixelify Sans', 'Courier New', monospace;
  text-align: center;
  isolation: isolate;
}

/* Viñeta: oscurece los bordes para que el título resalte */
.inicio::before {
  position: fixed;
  z-index: -1;
  inset: 0;
  background: radial-gradient(ellipse at center, rgba(27, 33, 59, 0.15) 0%, rgba(27, 33, 59, 0.7) 100%);
  content: '';
}

.inicio-titulo {
  animation: aparecer 1.2s ease-out both;
}

.inicio-eyebrow {
  margin-bottom: 22px;
  color: var(--sand);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 12px;
  letter-spacing: 4px;
  text-shadow: 2px 2px 0 var(--ink);
}

.inicio-titulo h1 {
  color: var(--cream);
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: clamp(36px, 8vw, 88px);
  line-height: 1.25;
  text-shadow:
    4px 4px 0 var(--brick),
    8px 8px 0 var(--ink);
}

.inicio-lema {
  margin-top: 26px;
  color: #ead9b5;
  font-size: 22px;
  text-shadow: 2px 2px 0 var(--ink);
}

.inicio-boton {
  padding: 14px 44px;
  border: 4px solid var(--ink);
  background: var(--brick);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 5px 0 var(--ink);
  color: var(--cream);
  cursor: pointer;
  font: inherit;
  font-size: 26px;
  font-weight: 600;
  animation: aparecer 1.2s 0.5s ease-out both;
  transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease;
}

.inicio-boton:hover {
  filter: brightness(1.1);
  transform: translateY(-2px);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 7px 0 var(--ink);
}

.inicio-boton:active {
  transform: translateY(2px);
  box-shadow:
    inset 0 0 0 3px var(--forest),
    0 2px 0 var(--ink);
}

.inicio-boton:focus-visible {
  outline: 3px solid var(--sand);
  outline-offset: 4px;
}

.inicio-pie {
  position: fixed;
  right: 0;
  bottom: 16px;
  left: 0;
  color: rgba(247, 245, 236, 0.6);
  font-size: 14px;
}

@keyframes aparecer {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .inicio-titulo,
  .inicio-boton {
    animation: none;
  }
}
</style>
