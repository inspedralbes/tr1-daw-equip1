<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useChatStore } from '@/stores/chat'

const props = defineProps({
  estoyMuerto: { type: Boolean, default: false },
})
const emit = defineEmits(['enviar'])
const store = useChatStore()
const text = ref('')
const llista = ref(null)
const missatgesOcults = ref(false)
let temporitzadorInactivitat

const missatgesVisibles = computed(() => store.missatges.filter((missatge) => (
  missatge.tipo === 'sistema' ||
  missatge.canal === (props.estoyMuerto ? 'muertos' : 'vivos')
)))

function reactivarXat() {
  missatgesOcults.value = false
  clearTimeout(temporitzadorInactivitat)
  temporitzadorInactivitat = setTimeout(() => {
    missatgesOcults.value = true
  }, 7000)
}

function colorNombre(nombre) {
  let tono = 0
  for (const caracter of nombre) {
    tono = (tono * 31 + caracter.charCodeAt(0)) % 360
  }
  return `hsl(${tono} 80% 75%)`
}

function enviar() {
  const net = text.value.trim()
  if (!net) return
  emit('enviar', net)
  text.value = ''
}

// Phaser escolta el teclat a tota la finestra: si no parem l'event,
// escriure "w" al xat mouria el personatge.
function tecles(event) {
  reactivarXat()
  event.stopPropagation()
  if (event.key === 'Escape') event.target.blur()
}

// Cada missatge nou, baixem al final de la llista
watch(missatgesVisibles, async () => {
  reactivarXat()
  await nextTick()
  if (llista.value) llista.value.scrollTop = llista.value.scrollHeight
})

onBeforeUnmount(() => clearTimeout(temporitzadorInactivitat))
</script>

<template>
  <aside class="xat" :class="{ 'xat-inactiu': missatgesOcults }" @pointerenter="reactivarXat">
    <ul ref="llista">
      <li v-for="(missatge, i) in missatgesVisibles" :key="i" :class="{ 'missatge-sistema': missatge.tipo === 'sistema' }">
        <template v-if="missatge.tipo === 'sistema'">{{ missatge.text }}</template>
        <template v-else>
          <strong :style="{ color: colorNombre(missatge.nom) }">{{ missatge.nom }}:</strong> {{ missatge.text }}
        </template>
      </li>
    </ul>
    <form @submit.prevent="enviar">
      <input
        v-model="text"
        maxlength="200"
        placeholder="Escriu un missatge…"
        @focus="reactivarXat"
        @input="reactivarXat"
        @keydown="tecles"
      />
      <button type="submit">Envia</button>
    </form>
  </aside>
</template>

<style scoped>
.xat {
  position: fixed;
  left: 12px;
  bottom: 12px;
  width: 260px;
  color: #fff;
  padding: 8px;
  z-index: 10;
  font-family: 'Pixelify Sans', monospace;
  text-shadow: 1px 1px 2px #1b120a;
}
ul {
  list-style: none;
  margin: 0 0 6px;
  padding: 0;
  max-height: 160px;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
  font-size: 16px;
  line-height: 1.4;
}
ul::-webkit-scrollbar { display: none; }
li { transition: opacity 1.2s ease, transform 1.2s ease; }
.xat-inactiu li { opacity: 0; transform: translateY(-4px); }
strong { font-weight: 700; }
form { display: flex; gap: 4px; }
input {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid rgba(255, 255, 255, 0.65);
  border-radius: 3px;
  background: rgba(27, 34, 56, 0.42);
  backdrop-filter: blur(6px);
  color: inherit;
  font: inherit;
  text-shadow: inherit;
}
input::placeholder { color: rgba(255, 255, 255, 0.8); }
button {
  border: 1px solid rgba(255, 255, 255, 0.65);
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-shadow: inherit;
  cursor: pointer;
}
</style>