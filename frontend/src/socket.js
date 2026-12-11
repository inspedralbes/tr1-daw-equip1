import { io } from 'socket.io-client'

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin

// Al conectar se envía el token de tester (si lo hay). El servidor lo comprueba
// y decide si este socket es "tester" o "normal".
export const socket = io(socketUrl, {
  auth: { token: localStorage.getItem('tokenTester') || '' },
})

// El servidor solo mira el token al conectar, así que para cambiar de modo
// (entrar como tester o volver a normal) hay que reconectar con el token nuevo.
export function reconectarConToken(token) {
  socket.auth = { token: token || '' }
  socket.disconnect().connect()
}

socket.on('connect', () => console.log('socket conectado', socket.id))
socket.on('connect_error', (e) => console.log('error de conexión:', e.message))
