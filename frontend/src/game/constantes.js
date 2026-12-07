// Valores fijos del juego. Para cambiar algo (velocidad, zoom...) se cambia aquí.

// Carpeta del mapa y las imágenes, dentro de frontend/public/
export const RUTA_ASSETS = "/assets/pueblo/";

// Zoom de la cámara. Si la pantalla es muy grande, se usa más para no ver fuera del mapa.
export const ZOOM = 2.5;

// Zoom cuando estoy en la cama (más cerca)
export const ZOOM_EN_CAMA = 7;

// Milisegundos que tarda la cámara en acercarse o alejarse
export const DURACION_DEL_ZOOM = 800;

// Las 8 casas. La posición en la lista es el número de casa (de 0 a 7).
// Con el nombre se busca el spawn ("inicio_personaje2"), la cama ("cama_personaje2") y el personaje.
export const CASAS = [
  "personaje1",
  "personaje2",
  "personaje3",
  "personaje4",
  "personaje5",
  "personaje6",
  "personaje7",
  "personaje8",
];

// Velocidad en píxeles por segundo
export const VELOCIDAD_ALDEANO = 70;
export const VELOCIDAD_LOBO = 95;

export const VELOCIDAD_FANTASMA = 110;

// Cada dibujo de los personajes mide 48 x 48 píxeles
export const TAMANO_FRAME = 48;

// Fila del dibujo donde están los pies. El lobo es más alto.
export const PIES_ALDEANO = 32;
export const PIES_LOBO = 43;

// Hacia dónde miran los dibujos de lado del pack
export const LADO_DEL_DIBUJO_ALDEANO = "izquierda";
export const LADO_DEL_DIBUJO_LOBO = "derecha";

// Tamaño de la caja de choque, que va en los pies
export const ANCHO_CAJA_CHOQUE = 10;
export const ALTO_CAJA_CHOQUE = 6;

// Orden de dibujo: el número más alto se dibuja encima
export const PROFUNDIDAD_SUELO = -2;
export const PROFUNDIDAD_DETALLES_SUELO = -1;
export const PROFUNDIDAD_NOCHE = 10000;
export const PROFUNDIDAD_LUCES = 10001;
export const PROFUNDIDAD_ICONOS = 10002;

// Tiempo mínimo entre dos envíos de mi posición al servidor
export const MILISEGUNDOS_ENTRE_ENVIOS = 80;

// Segundos antes de la noche en los que el pueblo se va oscureciendo (atardecer)
export const SEGUNDOS_DE_ATARDECER = 15;

// Píxeles a los que el lobo tiene que estar de la puerta de una casa para poder atacar
export const DISTANCIA_PARA_ATACAR = 24;

// Transparencia de los jugadores muertos (0 invisible, 1 normal)
export const TRANSPARENCIA_FANTASMA = 0.8;

// Color con el que se tiñe al fantasma (blanco azulado)
export const COLOR_FANTASMA = 0xbfe6ff;

// El fantasma flota: cuántos píxeles sube y cuántos milisegundos tarda en subir
export const ALTURA_FLOTE_FANTASMA = 3;
export const DURACION_FLOTE_FANTASMA = 900;
// Distancias de voz en píxeles del mapa
export const DISTANCIA_VOZ_NORMAL = 40;
export const DISTANCIA_VOZ_MAXIMA = 200;

// Etiquetas con el nombre encima de los personajes: letra pixelada con borde oscuro, como en los juegos
export const ESTILO_NOMBRE = {
  fontFamily: '"Pixelify Sans", monospace',
  fontSize: "16px",
  color: "#f2e6c8",
  stroke: "#2a1e14",
  strokeThickness: 5,
  shadow: {
    offsetX: 0,
    offsetY: 2,
    color: "#000000",
    blur: 0,
    stroke: true,
    fill: true,
  },
};
export const COLOR_NOMBRE = "#f2e6c8"; // los demás: color pergamino
export const COLOR_MI_NOMBRE = "#f2c14e"; // el mío: dorado
export const COLOR_NOMBRE_LOBO = "#ff6b5b"; // mis compañeros lobos (y yo, si soy lobo)
