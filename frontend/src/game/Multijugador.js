// Los personajes de los demás jugadores.
// Aquí no se usa Socket.IO: los datos llegan desde Vue con game.events.
import {
  CASAS,
  ZOOM_EN_CAMA,
  MILISEGUNDOS_ENTRE_ENVIOS,
  ALTURA_FLOTE_FANTASMA,
  DURACION_FLOTE_FANTASMA,
  TRANSPARENCIA_FANTASMA,
  ESTILO_NOMBRE,
  COLOR_NOMBRE,
  COLOR_NOMBRE_LOBO,
} from "./constantes.js";
import { EVENTOS } from "./eventos.js";
import { ponerAspecto } from "./Personajes.js";

const ALTURA_DEL_NOMBRE = -28; // píxeles por encima de los pies

export class Multijugador {
  constructor(escena, mapa) {
    this.escena = escena;
    this.mapa = mapa;
    this.remotos = new Map(); // id del jugador y su { grupo, sprite, nombre }
    this.datos = {}; // la última lista de los demás, tal como llega del servidor
    this.companerosLobo = new Set();
    this.ultimoEstadoEnviado = "";

    // Se guarda la función para poder quitarla después con off()
    this.alRecibirJugadores = (jugadores) => {
      this.sincronizar(jugadores);
    };
    escena.game.events.on(EVENTOS.JUGADORES_REMOTOS, this.alRecibirJugadores);

    // Un solo jugador se ha movido: no hace falta repasar a todos
    this.alMoverseJugador = (datos) => {
      const remoto = this.remotos.get(datos.id);
      if (remoto === undefined) {
        return; // todavía no lo tengo: llegará con la lista completa
      }
      this.actualizar(remoto, datos);
    };
    escena.game.events.on(
      EVENTOS.JUGADOR_REMOTO_MOVIDO,
      this.alMoverseJugador,
    );

    this.alRecibirCompanerosLobo = (ids) => {
      this.companerosLobo = new Set(ids);
      for (const [id, remoto] of this.remotos) {
        this.aplicarColorNombre(remoto, id);
      }
    };
    escena.game.events.on(
      EVENTOS.COMPANEROS_LOBO,
      this.alRecibirCompanerosLobo,
    );
  }

  // Recibe la lista completa de los demás: { id: { id, nom, casa, x, y, dir, andando, forma, durmiendo } }
  // y deja la pantalla igual que la lista.
  sincronizar(jugadores) {
    this.datos = jugadores;
    // Borrar los que ya no están en la lista
    for (const [id, remoto] of this.remotos) {
      const sigueEnLaLista = jugadores[id] !== undefined;
      if (!sigueEnLaLista) {
        this.escena.tweens.killTweensOf(remoto.grupo);
        this.escena.tweens.killTweensOf(remoto.sprite); // también el tween de flotar
        remoto.grupo.destroy();
        this.remotos.delete(id);
      }
    }

    // Crear los nuevos y actualizar todos
    for (const id in jugadores) {
      const datos = jugadores[id];
      let remoto = this.remotos.get(id);
      if (remoto === undefined) {
        remoto = this.crear(datos);
      }
      this.actualizar(remoto, datos);
    }
  }

  // Crea un container con el personaje y su nombre, para moverlos juntos

  crear(datos) {
    // 'personaje2' + '-Idle-D' --> da 'personaje2-Idle-D'
    const personaje = datos.personaje || CASAS[datos.casa];
    const sprite = this.escena.add.sprite(0, 0, personaje + "-Idle-D");
    sprite.personaje = personaje;

    const nombre = this.escena.add.text(
      0,
      ALTURA_DEL_NOMBRE,
      datos.nom,
      ESTILO_NOMBRE,
    );
    nombre.setOrigin(0.5, 1);
    nombre.setResolution(ZOOM_EN_CAMA); // se dibuja con más detalle para que con el zoom se vea nítido
    nombre.setScale(0.5); // letra grande reducida a la mitad: con el zoom queda fina
    // Si todavía no se ha movido (x es null), aparece en la puerta de su casa
    let posicion = datos;
    if (datos.x === null) {
      posicion = this.mapa.spawnDeCasa(datos.casa);
    }
    const grupo = this.escena.add.container(posicion.x, posicion.y, [
      sprite,
      nombre,
    ]);

    // destinoX/destinoY: a dónde va el tween de movimiento (null si aún no se ha movido)
    const remoto = {
      grupo: grupo,
      sprite: sprite,
      nombre: nombre,
      destinoX: datos.x,
      destinoY: datos.y,
    };
    this.remotos.set(datos.id, remoto);
    return remoto;
  }
  // Pone el nombre, la posición, la animación y la profundidad de un jugador remoto
  actualizar(remoto, datos) {
    remoto.nombre.setText(datos.nom);
    this.aplicarColorNombre(remoto, datos.id);

    // Si ha cambiado de sitio, se mueve poco a poco con un tween en lugar de saltar.
    // Se compara con el destino del tween, no con la posición actual: a mitad de un tween
    // la posición todavía no es la final, y reiniciarlo haría que el personaje fuera a tirones.
    const haCambiadoDeSitio =
      datos.x !== null &&
      (datos.x !== remoto.destinoX || datos.y !== remoto.destinoY);
    if (haCambiadoDeSitio) {
      remoto.destinoX = datos.x;
      remoto.destinoY = datos.y;
      this.escena.tweens.killTweensOf(remoto.grupo); // para el tween anterior
      this.escena.tweens.add({
        targets: remoto.grupo,
        x: datos.x,
        y: datos.y,
        duration: MILISEGUNDOS_ENTRE_ENVIOS, // el tiempo que tarda en llegar el siguiente mensaje
        ease: "Linear",
      });
    }

    ponerAspecto(remoto.sprite, {
      forma: datos.forma,
      direccion: datos.dir,
      andando: datos.andando,
      durmiendo: datos.durmiendo,
    });

    // Los muertos son fantasmas: medio transparentes, teñidos de azul y flotando
    if (datos.muerto) {
      remoto.grupo.setAlpha(TRANSPARENCIA_FANTASMA);

      // El tween se crea solo una vez: si ya flota, no se crea otro
      if (!remoto.flotando) {
        remoto.flotando = true;
        this.escena.tweens.add({
          targets: remoto.sprite,
          y: -ALTURA_FLOTE_FANTASMA, // el sprite sube dentro de su grupo
          duration: DURACION_FLOTE_FANTASMA,
          yoyo: true, // al llegar arriba vuelve abajo
          repeat: -1, // y así siempre
          ease: "Sine.easeInOut", // suave al subir y al bajar
        });
      }
      // Solo los fantasmas ven a los fantasmas: si yo estoy vivo no lo veo
      remoto.grupo.setVisible(this.escena.estoyMuerto);
    } else {
      remoto.grupo.setAlpha(1);
      remoto.grupo.setVisible(true);
    }
    // El nombre no se ve si duerme ni si es de noche
    const nombreVisible = !datos.durmiendo && !this.escena.esDeNoche;
    remoto.nombre.setVisible(nombreVisible);

    // Más abajo en el mapa = se dibuja delante. Dormido va por encima de la cama.
    let profundidad = remoto.grupo.y;
    if (datos.y !== null) {
      profundidad = datos.y;
    }
    if (datos.durmiendo) {
      profundidad = profundidad + 20; // encima de la cama
    }
    // Así que se lee: «al grupo de este jugador, ponle esta profundidad».
    remoto.grupo.setDepth(profundidad);
  }

  // Color del nombre de otro jugador: rojo si es mi compañero lobo, pergamino si no
  aplicarColorNombre(remoto, id) {
    if (this.companerosLobo.has(id)) {
      remoto.nombre.setColor(COLOR_NOMBRE_LOBO);
    } else {
      remoto.nombre.setColor(COLOR_NOMBRE);
    }
  }

  // Enseña u oculta los nombres de todos los demás. De noche no se ven.
  mostrarNombres(visibles) {
    for (const remoto of this.remotos.values()) {
      remoto.nombre.setVisible(visibles);
    }
  }

  // Se llama en cada frame con mi jugador. Solo avisa a Vue si mi estado ha cambiado.
  detectarCambioLocal(jugador, durmiendo) {
    const estado = {
      x: Math.round(jugador.x),
      y: Math.round(jugador.y),
      dir: jugador.direccion,
      andando: jugador.body.velocity.x !== 0 || jugador.body.velocity.y !== 0,
      forma: jugador.forma,
      durmiendo: durmiendo,
    };

    this.escena.game.events.emit(EVENTOS.POSICION_LOCAL, {
      x: estado.x,
      y: estado.y,
    });

    // Se pasa a texto para compararlo con el estado anterior
    const estadoEnTexto = JSON.stringify(estado);
    if (estadoEnTexto !== this.ultimoEstadoEnviado) {
      this.ultimoEstadoEnviado = estadoEnTexto;
      this.escena.game.events.emit(EVENTOS.MOVIMIENTO_LOCAL, estado);
    }
  }

  // Deja de escuchar a Vue y borra los personajes. Se llama al cerrar la escena.
  destruir() {
    this.escena.game.events.off(
      EVENTOS.JUGADORES_REMOTOS,
      this.alRecibirJugadores,
    );
    this.escena.game.events.off(
      EVENTOS.JUGADOR_REMOTO_MOVIDO,
      this.alMoverseJugador,
    );
    this.escena.game.events.off(
      EVENTOS.COMPANEROS_LOBO,
      this.alRecibirCompanerosLobo,
    );
    for (const remoto of this.remotos.values()) {
      this.escena.tweens.killTweensOf(remoto.grupo);
      remoto.grupo.destroy();
    }
    this.remotos.clear();
  }
}
