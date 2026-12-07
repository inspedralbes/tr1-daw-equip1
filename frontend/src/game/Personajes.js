// Personajes: carga las hojas, crea las animaciones y elige el dibujo de cada momento.
// Hojas de cada personaje: D_ (de frente), S_ (de lado), U_ (de espaldas), Idle (quieto),
// Walk (andando) y Sleep (dormido, solo los aldeanos).

import {
  CASAS,
  TAMANO_FRAME,
  PIES_ALDEANO,
  PIES_LOBO,
  LADO_DEL_DIBUJO_ALDEANO,
  LADO_DEL_DIBUJO_LOBO,
  ANCHO_CAJA_CHOQUE,
  ALTO_CAJA_CHOQUE,
  TRANSPARENCIA_FANTASMA,
} from "./constantes.js";

const VISTAS = ["D", "S", "U"];
const ACCIONES = ["Idle", "Walk"];
const DIBUJOS_POR_SEGUNDO = { Idle: 6, Walk: 10, Sleep: 3 };
// Los fantasmas se mueven más despacio: la cola serpentea con calma
const DIBUJOS_POR_SEGUNDO_FANTASMA = { Idle: 3, Walk: 5 };

// Los 8 aldeanos y el lobo
const ASPECTOS = [...CASAS, "lobo"];

// Se llama desde preload()
export function cargarPersonajes(escena) {
  const tamano = { frameWidth: TAMANO_FRAME, frameHeight: TAMANO_FRAME };

  // Clave de cada hoja: "aspecto-accion-vista", por ejemplo "personaje2-Walk-S"
  for (const aspecto of ASPECTOS) {
    for (const accion of ACCIONES) {
      for (const vista of VISTAS) {
        const clave = aspecto + "-" + accion + "-" + vista;
        const ruta =
          "personajes/" + aspecto + "/" + vista + "_" + accion + ".png";
        escena.load.spritesheet(clave, ruta, tamano);
      }
    }
  }

  // Hoja de dormir de cada aldeano, por ejemplo "personaje2-Sleep"
  for (const aldeano of CASAS) {
    escena.load.spritesheet(
      aldeano + "-Sleep",
      "personajes/" + aldeano + "/Sleep.png",
      tamano,
    );
  }

  // Hojas de fantasma de cada aldeano, por ejemplo "personaje2-Fantasma-Walk-S"
  for (const aldeano of CASAS) {
    for (const accion of ACCIONES) {
      for (const vista of VISTAS) {
        const clave = aldeano + "-Fantasma-" + accion + "-" + vista;
        const ruta =
          "personajes/" +
          aldeano +
          "/Fantasma_" +
          vista +
          "_" +
          accion +
          ".png";
        escena.load.spritesheet(clave, ruta, tamano);
      }
    }
  }
}

// Se llama desde create(). Cada animación tiene la misma clave que su hoja.
export function crearAnimaciones(escena) {
  for (const aspecto of ASPECTOS) {
    for (const accion of ACCIONES) {
      for (const vista of VISTAS) {
        const clave = aspecto + "-" + accion + "-" + vista;
        escena.anims.create({
          key: clave,
          frames: escena.anims.generateFrameNumbers(clave),
          frameRate: DIBUJOS_POR_SEGUNDO[accion],
          repeat: -1, // se repite siempre
        });
      }
    }
  }

  for (const aldeano of CASAS) {
    const clave = aldeano + "-Sleep";
    escena.anims.create({
      key: clave,
      frames: escena.anims.generateFrameNumbers(clave),
      frameRate: DIBUJOS_POR_SEGUNDO.Sleep,
      repeat: -1,
    });
  }

  // Animaciones de fantasma: igual que las normales, con "-Fantasma" en la clave
  for (const aldeano of CASAS) {
    for (const accion of ACCIONES) {
      for (const vista of VISTAS) {
        const clave = aldeano + "-Fantasma-" + accion + "-" + vista;
        escena.anims.create({
          key: clave,
          frames: escena.anims.generateFrameNumbers(clave),
          frameRate: DIBUJOS_POR_SEGUNDO_FANTASMA[accion],
          repeat: -1,
        });
      }
    }
  }
}

// Letra de la hoja según la dirección
function vistaDe(direccion) {
  if (direccion === "abajo") {
    return "D";
  }
  if (direccion === "arriba") {
    return "U";
  }
  return "S";
}

// Pone la animación correcta a un personaje (el mío o el de otro jugador).
// sprite.personaje tiene el nombre de su casa: 'personaje1', 'personaje2'...
// estado: { forma, direccion, andando, durmiendo }
export function ponerAspecto(sprite, estado) {
  // Dormido: dibujo de la cama, centrado
  if (estado.durmiendo) {
    sprite.setOrigin(0.5, 0.5);
    sprite.setFlipX(false);
    sprite.anims.play(sprite.personaje + "-Sleep", true);
    return;
  }

  let aspecto = sprite.personaje;
  let pies = PIES_ALDEANO;
  let ladoDelDibujo = LADO_DEL_DIBUJO_ALDEANO;
  if (estado.forma === "lobo") {
    aspecto = "lobo";
    pies = PIES_LOBO;
    ladoDelDibujo = LADO_DEL_DIBUJO_LOBO;
  }
  // Fantasma: el mismo aldeano, pero con sus hojas de fantasma
  if (estado.forma === "fantasma") {
    aspecto = sprite.personaje + "-Fantasma";
  }

  // La posición (x, y) del sprite es la de sus pies
  sprite.setOrigin(0.5, pies / TAMANO_FRAME);

  // Si va hacia el lado contrario al del dibujo, se voltea
  const vaDeLado =
    estado.direccion === "izquierda" || estado.direccion === "derecha";
  const hayQueVoltear = vaDeLado && estado.direccion !== ladoDelDibujo;
  sprite.setFlipX(hayQueVoltear);

  let accion = "Idle";
  if (estado.andando) {
    accion = "Walk";
  }
  // true: si la animación ya se está reproduciendo, no vuelve a empezar
  sprite.anims.play(
    aspecto + "-" + accion + "-" + vistaDe(estado.direccion),
    true,
  );

  // Solo mi jugador tiene física. Su caja de choque va en los pies.
  if (sprite.body) {
    sprite.body.setSize(ANCHO_CAJA_CHOQUE, ALTO_CAJA_CHOQUE, false);
    sprite.body.setOffset(
      (TAMANO_FRAME - ANCHO_CAJA_CHOQUE) / 2,
      pies - ALTO_CAJA_CHOQUE,
    );
  }
}
