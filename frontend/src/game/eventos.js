//Nombres de los mensajes entre Phaser y Vue.
//Se envían con game.events.emit(nombre, datos) y se reciben con game.events.on(nombre, funcion).

export const EVENTOS = {
    //De Phaser a Vue
    ESCENA_LISTA: 'escena-lista',               // el mapa ya está cargado
    MOVIMIENTO_LOCAL: 'movimiento-local',       // mi jugador ha cambiado de posición o de estado
    CAMBIO_ZONA: 'cambio-zona',                 // he entrado o salido de una casa o de la plaza
    CAMBIO_NOCHE: 'cambio-noche',               // ha cambiado de día a noche o al revés
    CAMBIO_FORMA: 'cambio-forma',               // he pasado a lobo o a aldeano
    AVISO_CERCANO: 'aviso-cercano',             // tengo cerca algo que se usa con E
    ABRIR_DIALOGO: 'abrir-dialogo',             // hay que abrir la ventana del tablón o del pozo
    
    //De Vue a Phaser
    MI_CASA: 'red:mi-casa',                     // el servidor me ha dado casa
    JUGADORES_REMOTOS: 'red:jugadores',         // lista actualizada de los demás jugadores
    DIALOGO_CERRADO: 'dialogo-cerrado',         // se ha cerrado la ventana
};