<script setup>
import { ref, watch, nextTick } from 'vue'
import { useChatStore } from '@/stores/chat'

const emit = defineEmits(['enviar'])
const store = useChatStore()
const text = ref('')
const llista = ref(null)

function enviar() {
  const net = text.value.trim()
  if (!net) return
  emit('enviar', net)
  text.value = ''
}

// Phaser escolta el teclat a tota la finestra: si no parem l'event,
// escriure "w" al xat mouria el personatge.
function tecles(event) {
  event.stopPropagation()
  if (event.key === 'Escape') event.target.blur()
}

// Cada missatge nou, baixem al final de la llista
watch(() => store.missatges.length, async () => {
  await nextTick()
  if (llista.value) llista.value.scrollTop = llista.value.scrollHeight
})
</script>

<template>
  <aside class="xat">
    <ul ref="llista">
      <li v-for="(missatge, i) in store.missatges" :key="i">
        <strong>{{ missatge.nom }}:</strong> {{ missatge.text }}
      </li>
    </ul>
    <form @submit.prevent="enviar">
      <input v-model="text" maxlength="200" placeholder="Escriu un missatge…" @keydown="tecles" />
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
  background: #1b2238;
  color: #fff;
  border-radius: 8px;
  padding: 8px;
  z-index: 10;
}
ul { list-style: none; margin: 0 0 6px; padding: 0; max-height: 160px; overflow-y: auto; font-size: 13px; }
form { display: flex; gap: 4px; }
input { flex: 1; min-width: 0; }
</style>