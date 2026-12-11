// Sonidos cortos de la interfaz (botones, listo, abrir menús). Los archivos están en public/assets/sonidos/.
const RUTA_SONIDOS = '/assets/sonidos/'
const VOLUMEN_UI = 0.5

const cargados = {} // un Audio por sonido, para no descargarlo cada vez

// nombre: 'button', 'mark-ready', 'all-ready' u 'open-hud'
export function reproducirSonido(nombre) {
  if (!cargados[nombre]) {
    cargados[nombre] = new Audio(RUTA_SONIDOS + nombre + '.ogg')
    cargados[nombre].volume = VOLUMEN_UI
  }
  const sonido = cargados[nombre]
  sonido.currentTime = 0 // si ya sonaba, vuelve a empezar
  // Si el navegador aún no deja sonar nada (no ha habido clic), no pasa nada
  sonido.play().catch(() => {})
}
