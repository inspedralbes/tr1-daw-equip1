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
            texto: 'Paseáis por el pueblo, habláis y os fijáis en todo.\n\nLas casas no tienen techo: lo que pasa dentro se ve desde fuera.\n\nCada noche el POZO de la plaza elige a alguien y le susurra una pista verdadera sobre los lobos. ¿La contará tal cual... o mentirá?',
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

// Ventana del tablón: { titulo, icono, paginas }
export function dialogoDelTablon(numeroDeJugadores, numeroDeLobos) {
    return {
        titulo: 'Tablón de anuncios',
        icono: 'icono_tablon',
        paginas: comoJugar(numeroDeJugadores, numeroDeLobos),
    };
}

// ----- Ventanas del pozo -----
// Cada noche el pozo elige a una persona. Solo ella oye la pista, y decide si la cuenta o miente.

// Antes de la primera noche el pozo no dice nada
export function dialogoPozoEnSilencio() {
    return {
        titulo: 'El pozo',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'Silencio',
            texto: 'Te asomas al pozo, pero solo se oye el agua.\n\nCada noche el pozo elige a alguien y le susurra un secreto sobre los lobos.',
        }],
    };
}

// Hoy el pozo ha elegido a otra persona
export function dialogoPozoDeOtro(nombreDelElegido) {
    return {
        titulo: 'El pozo',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'No es tu turno',
            texto: 'El eco no te contesta.\n\nHoy el pozo solo le habla a ' + nombreDelElegido + '.\nPregúntale qué ha oído... y decide si le crees.',
        }],
    };
}

// Hoy el pozo me ha elegido a mí: mi pista secreta
export function dialogoPozoConPista(dia, pista) {
    return {
        titulo: 'El pozo',
        icono: 'icono_pozo',
        paginas: [{
                subtitulo: 'El pozo te ha elegido (día ' + dia + ')',
                texto: 'Te asomas y el eco te susurra:\n\n«' + pista + '»',
            },
            {
                subtitulo: 'Solo tú lo has oído',
                texto: 'Nadie más puede escuchar al pozo hoy.\n\nPuedes contarlo tal cual... o mentir.\nEl pozo nunca miente. Tú, quizá sí.',
            },
        ],
    };
}