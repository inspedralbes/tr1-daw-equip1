<script setup>
import { ref, watch, nextTick } from 'vue'
import { useChatStore } from '@/stores/chat'

const emit = defineEmits(['enviar'])

const store = useChatStore()
const text = ref('')
const llista = ref(null)

function enviar() {
  const net = text.value.trim()
  if (net === '') return

  emit('enviar', net)
  text.value = ''
}

// Les tecles escrites al xat no han d'arribar al joc (WASD, E, N, C).
// Amb Esc, el xat deixa de tenir el focus i tornem a controlar el personatge.
function tecles(event) {
  event.stopPropagation()
  if (event.key === 'Escape') event.target.blur()
}

// Quan arriba un missatge nou, baixem al final de la llista
watch(() => store.missatges.length, async () => {
  await nextTick()
  llista.value.scrollTop = llista.value.scrollHeight
})
</script>

<template>
  <aside class="xat">
    <h2>Xat</h2>

    <ul ref="llista">
      <li v-for="(missatge, index) in store.missatges" :key="index">
        <strong :style="{ color: missatge.avatar }">{{ missatge.nom }}:</strong>
        {{ missatge.text }}
      </li>
    </ul>

    <form @submit.prevent="enviar">
      <input v-model="text" maxlength="200" placeholder="Escriu un missatge" @keydown="tecles" />
      <button type="submit">Enviar</button>
    </form>
  </aside>
</template>

<style scoped>
.xat {
  display: flex;
  flex-direction: column;
  width: 260px;
  height: 480px;
  box-sizing: border-box;
  padding: 12px;
  background: #1b2238;
  color: #ffffff;
  border-radius: 12px;
}

h2 {
  margin: 0 0 8px;
  font-size: 20px;
}

ul {
  flex: 1;
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

li {
  margin-bottom: 6px;
}

form {
  display: flex;
  gap: 6px;
}

input {
  flex: 1;
  min-width: 0;
  padding: 6px;
}
</style>