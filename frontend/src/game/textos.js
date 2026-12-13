// Textos del tauler d'anuncis i del pou.
// Cada página es { subtitulo, texto }. "\n" es un salto de línea.

// Pàgines del tauler amb el nombre de jugadors i de llops de la partida
export function comoJugar(numeroDeJugadores, numeroDeLobos) {
    // Plural: «s'hi amaguen 2 LLOPS»
    let lobos = numeroDeLobos + ' LLOPS';
    let verbo = "s'hi amaguen";

    // Singular: «s'hi amaga 1 LLOP»
    if (numeroDeLobos === 1) {
        lobos = '1 LLOP';
        verbo = "s'hi amaga";
    }

    return [{
            subtitulo: 'De què va?',
            texto: 'Sou ' + numeroDeJugadores + ' veïns del poble.\nEntre vosaltres ' + verbo + ' ' + lobos + '.\n\nEls vilatans han de descobrir qui són abans no sigui massa tard.',
        },
        {
            subtitulo: 'El dia',
            texto: 'Passegeu pel poble, parleu i us fixeu en tot.\n\nLes cases no tenen sostre: el que passa a dins es veu des de fora.\n\nCada nit, el POU de la plaça tria algú i li xiuxiueja una pista certa sobre els llops. La dirà tal com és... o mentirà?',
        },
        {
            subtitulo: 'La nit',
            texto: 'Els vilatans tornen a casa i dormen.\n\nEls llops surten, es reuneixen a la plaça i poden eliminar un vilatà (o ningú).',
        },
        {
            subtitulo: 'La votació',
            texto: 'A trenc d’alba es descobreix què ha passat i se’n debat.\n\nDesprés, tothom vota. Si algú obté la majoria, queda expulsat.',
        },
        {
            subtitulo: 'Qui guanya?',
            texto: 'Guanyen els VILATANS si expulsen ' + lobos + '.\n\nGuanyen els LLOPS si arriben a ser tants com els vilatans (per exemple, 2 contra 2).',
        },
    ];
}

// Finestra del tauler: { titol, icona, pagines }
export function dialogoDelTablon(numeroDeJugadores, numeroDeLobos) {
    return {
        titulo: "Tauler d'anuncis",
        icono: 'icono_tablon',
        paginas: comoJugar(numeroDeJugadores, numeroDeLobos),
    };
}

// ----- Finestres del pou -----
// Cada nit el pou tria una persona. Només ella sent la pista i decideix si l'explica o menteix.

// Abans de la primera nit, el pou no diu res
export function dialogoPozoEnSilencio() {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'Silenci',
            texto: 'T\'aboques al pou, però només se sent l’aigua.\n\nCada nit, el pou tria algú i li xiuxiueja un secret sobre els llops.',
        }],
    };
}

// Avui el pou ha triat una altra persona
export function dialogoPozoDeOtro(nombreDelElegido) {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
            subtitulo: 'No és el teu torn',
            texto: 'L’eco no et respon.\n\nAvui el pou només parla amb ' + nombreDelElegido + '.\nPregunta-li què ha sentit... i decideix si te’l creus.',
        }],
    };
}

// Avui el pou m’ha triat: la meva pista secreta
export function dialogoPozoConPista(dia, pista) {
    return {
        titulo: 'El pou',
        icono: 'icono_pozo',
        paginas: [{
                subtitulo: 'El pou t’ha triat (dia ' + dia + ')',
                texto: 'T’hi aboques i l’eco et xiuxiueja:\n\n«' + pista + '»',
            },
            {
                subtitulo: 'Només tu ho has sentit',
                texto: 'Avui ningú més no pot sentir el pou.\n\nPots explicar-ho tal com és... o mentir.\nEl pou mai no menteix. Tu, potser sí.',
            },
        ],
    };
}