//Nombres de los mensajes entre Phaser y Vue.
//Se envían con game.events.emit(nombre, datos) y se reciben con game.events.on(nombre, funcion).

export const EVENTOS = {
    //De Phaser a Vue
    ESCENA_LISTA: 'escena-lista',               // el mapa ya está cargado
    MOVIMIENTO_LOCAL: 'movimiento-local',       // mi jugador ha cambiado de posición o de estado
    POSICION_LOCAL: 'posicion-local',           // posición actual de mi jugador, en cada frame
    CAMBIO_ZONA: 'cambio-zona',                 // he entrado o salido de una casa o de la plaza
    PEDIR_CAMBIO_NOCHE: 'pedir-cambio-noche',   // se ha pulsado N: hay que pedírselo al servidor
    PEDIR_MORIR: 'pedir-morir',                 // se ha pulsado M: quiero morirme para probar
    CAMBIO_FORMA: 'cambio-forma',               // he pasado a lobo o a aldeano
    AVISO_CERCANO: 'aviso-cercano',             // tengo cerca algo que se usa con E
    ABRIR_DIALOGO: 'abrir-dialogo',             // hay que abrir la ventana del tablón
    MIRAR_POZO: 'mirar-pozo',                   // me he asomado al pozo: Vue pregunta al servidor si hay pista para mí    
    VOTAR_LOBO: 'votar-lobo',                   // soy lobo y he pulsado E en una puerta: id de la víctima

    //De Vue a Phaser
    MI_CASA: 'red:mi-casa',                     // el servidor me ha dado casa
    JUGADORES_REMOTOS: 'red:jugadores',         // lista actualizada de los demás jugadores
    JUGADOR_REMOTO_MOVIDO: 'red:jugador-movido', // otro jugador se ha movido (solo ese jugador)
    COMPANEROS_LOBO: 'red:companeros-lobo',     // IDs privados de los demás licántropos
    MI_ROL: 'red:mi-rol',                     // el servidor me ha dicho si soy lobo o aldeano
    MOMENTO: 'red:momento',                       // el servidor dice si es de día o de noche
    TIEMPO: 'red:tiempo',                       // segundos que quedan, duración de la fase y día
    DIALOGO_CERRADO: 'dialogo-cerrado',         // se ha cerrado la ventana
    ESTOY_MUERTO: 'red:estoy-muerto',           // los lobos me han matado: soy un fantasma
};
