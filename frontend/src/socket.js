import { io } from 'socket.io-client'

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin

export const socket = io(socketUrl)

socket.on('connect', () => console.log('socket conectado', socket.id))
socket.on('connect_error', (e) => console.log('error de conexión:', e.message))
