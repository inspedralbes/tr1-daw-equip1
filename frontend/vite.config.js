import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  test: {
    include: ['src/tests/**/*.test.js'],
  },
  server: {
    host: process.env.DOCKER_DEV === 'true' ? true : 'localhost',
    strictPort: true,
    watch: {
      usePolling: process.env.DOCKER_DEV === 'true',
      interval: 500,
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
