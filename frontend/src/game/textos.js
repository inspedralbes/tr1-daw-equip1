// Textos del tablón y del pozo.
// Cada página es { subtitulo, texto }. "\n" es un salto de línea.

// Páginas del tablón con el número de jugadores y de lobos de la partida
export function comoJugar(numeroDeJugadores, numeroDeLobos) {
    // Plural: "se esconden 2 LOBOS" 
    let lobos = numeroDeLobos + ' LOBOS';
    let verbo = 'se esconden';

    // Singular: "se esconde 1 LOBO"
    if (numeroDeLobos === 1) {
        lobos = '1 LOBO';
        verbo = 'se esconde';
    }

    return [{
            subtitulo: '¿De qué va?',
            texto: 'Sois ' + numeroDeJugadores + ' vecinos del pueblo.\nEntre vosotros ' + verbo + ' ' + lobos + '.\n\nLos aldeanos tienen que descubrir quiénes son antes de que sea tarde.',
        },
        {
            subtitulo: 'El día',
            texto: 'Paseáis por el pueblo, habláis y os fijáis en todo.\n\nLas casas no tienen techo: lo que pasa dentro se ve desde fuera.\n\nAsómate al POZO de la plaza: cada día te da una pista nueva.',
        },
        {
            subtitulo: 'La noche',
            texto: 'Los aldeanos vuelven a su casa y duermen.\n\nLos lobos salen, se reúnen en la plaza y pueden eliminar a 1 aldeano (o a nadie).',
        },
        {
            subtitulo: 'La votación',
            texto: 'Al amanecer se descubre qué ha pasado y se debate.\n\nDespués, todos votan. Si alguien saca mayoría, queda expulsado y se revela su rol.',
        },
        {
            subtitulo: '¿Quién gana?',
            texto: 'Ganan los ALDEANOS si expulsan a ' + lobos + '.\n\nGanan los LOBOS si llegan a ser tantos como los aldeanos (por ejemplo, 2 contra 2).',
        },
    ];
}

// Una pista por día. Más adelante las tendría que mandar el servidor,
// porque aquí cualquiera las puede ver mirando el código.
export const PISTAS = [
    'Uno de los lobos vive en la fila de casas de arriba.',
    'Un lobo viste de un color frío.',
    'Laia es inocente, eso seguro.',
    'El nombre de uno de los lobos empieza por «N».',
    'El otro lobo vive al lado de una casa con chimenea.',
];
// Ventana del tablón: { titulo, icono, paginas }
export function dialogoDelTablon(numeroDeJugadores, numeroDeLobos) {
    return {
        titulo: 'Tablón de anuncios',
        icono: 'icono_tablon',
        paginas: comoJugar(numeroDeJugadores, numeroDeLobos),
    };
}

// Ventana del pozo con la pista del día. Si no quedan pistas, repite la última.
export function dialogoDelPozo(dia) {
    let numeroDePista = dia - 1; // el día 1 usa la pista 0
    if (numeroDePista >= PISTAS.length) {
        numeroDePista = PISTAS.length - 1;
    }
    const pista = PISTAS[numeroDePista];

    return {
        titulo: 'El pozo',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'Pista del día ' + dia,
            texto: 'Te asomas al pozo y el eco te susurra:\n\n«' + pista + '»',
        }, ],
    };
}