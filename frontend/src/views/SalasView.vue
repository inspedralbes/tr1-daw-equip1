<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePartidasStore } from '@/stores/partidas'
import { useUserStore } from '@/stores/user'

const codigo = ref('')
const router = useRouter()
const store = usePartidasStore()
const user = useUserStore()

async function entrar(id) {
  const res = await store.unirse({ id }, user.nom)
  if (res.error) return alert(res.error)
  router.push('/lobby')
}

async function unirse() {
  const res = await store.unirse({ codigo: codigo.value.trim() }, user.nom)
  if (res.error) return alert(res.error)
  router.push('/lobby')
}

const crear = () => router.push('/crear')
</script>

<template>
  <div>
    <div>
      <input v-model="codigo" placeholder="Código" />
      <button @click="unirse">Unirse</button>
    </div>

    <h2>Partidas públicas</h2>
    <ul>
      <li v-for="p in store.partidas" :key="p.id">
        <button :disabled="p.jugadores >= p.max" @click="entrar(p.id)">
          {{ p.titulo }} ({{ p.jugadores }}/{{ p.max }})
        </button>
      </li>
    </ul>

    <div style="text-align: right">
      <button @click="crear">Crear</button>
    </div>
  </div>
</template>