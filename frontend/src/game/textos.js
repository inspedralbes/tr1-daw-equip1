// Textos del tablón y del pozo.
// Cada página es { subtitulo, texto }. "\n" es un salto de línea.

// Páginas del tablón con el número de jugadores y de lobos de la partida
export function comoJugar(numeroDeJugadores, numeroDeLobos) {
    // Plural: "se esconden 2 LOBOS"
    let lobos = numeroDeLobos + ' LLOPS';
    let verbo = 's\'amaguen';

    // Singular: "se esconde 1 LOBO"
    if (numeroDeLobos === 1) {
        lobos = '1 LLOP';
        verbo = 's\'amaga';
    }

    return [{
            subtitulo: 'De què va?',
            texto: 'Sou ' + numeroDeJugadores + ' veïns del poble.\nEntre vosaltres ' + verbo + ' ' + lobos + '.\n\nEls vilatans han de descobrir qui són abans que sigui massa tard.',
        },
        {
            subtitulo: 'El dia',
            texto: 'Passegeu pel poble, parleu i us fixeu en tot.\n\nLes cases no tenen sostre: el que passa a dins es veu des de fora.\n\nCada nit el POU de la plaça tria algú i li xiuxiueja una pista certa sobre els llops. L\'explicarà tal qual... o mentirà?',
        },
        {
            subtitulo: 'La nit',
            texto: 'Els vilatans tornen a casa seva i dormen.\n\nEls llops surten, es reuneixen a la plaça i poden eliminar 1 vilatà (o ningú).',
        },
        {
            subtitulo: 'La votació',
            texto: 'A trenc d\'alba es descobreix què ha passat i es debat.\n\nDesprés, tothom vota. Si algú treu majoria, queda expulsat.',
        },
        {
            subtitulo: 'Qui guanya?',
            texto: 'Guanyen els VILATANS si expulsen ' + lobos + '.\n\nGuanyen els LLOPS si arriben a ser tants com els vilatans (per exemple, 2 contra 2).',
        },
    ];
}

// Ventana del tablón: { titulo, icono, paginas }
export function dialogoDelTablon(numeroDeJugadores, numeroDeLobos) {
    return {
        titulo: 'Tauler d\'anuncis',
        icono: 'icono_tablon',
        paginas: comoJugar(numeroDeJugadores, numeroDeLobos),
    };
}

// ----- Ventanas del pozo -----
// Cada noche el pozo elige a una persona. Solo ella oye la pista, y decide si la cuenta o miente.

// Antes de la primera noche el pozo no dice nada
export function dialogoPozoEnSilencio() {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'Silenci',
            texto: 'Treus el cap al pou, però només se sent l\'aigua.\n\nCada nit el pou tria algú i li xiuxiueja un secret sobre els llops.',
        }],
    };
}

// Hoy el pozo ha elegido a otra persona
export function dialogoPozoDeOtro(nombreDelElegido) {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'No és el teu torn',
            texto: 'L\'eco no et contesta.\n\nAvui el pou només parla amb ' + nombreDelElegido + '.\nPregunta-li què ha sentit... i decideix si te\'l creus.',
        }],
    };
}

// Hoy el pozo me ha elegido a mí: mi pista secreta
export function dialogoPozoConPista(dia, pista) {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
                subtitulo: 'El pou t\'ha triat (dia ' + dia + ')',
                texto: 'Treus el cap i l\'eco et xiuxiueja:\n\n«' + pista + '»',
            },
            {
                subtitulo: 'Només tu ho has sentit',
                texto: 'Ningú més pot escoltar el pou avui.\n\nPots explicar-ho tal qual... o mentir.\nEl pou no menteix mai. Tu, potser sí.',
            },
        ],
    };
}