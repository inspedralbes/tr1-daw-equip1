// pistas.js — Pistas del pozo sobre los lobos.
// Cada noche el pozo elige a una persona y le da una pista VERDADERA. Esa persona decide si la cuenta o miente.
// Las pistas nunca dicen el nombre de un lobo y van siendo más claras hasta la noche 10.

// Elige un elemento al azar de una lista
function alAzar(lista) {
  const posicion = Math.floor(Math.random() * lista.length);
  return lista[posicion];
}

// Desordena una lista (devuelve una copia)
function desordenar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const guardado = copia[i];
    copia[i] = copia[j];
    copia[j] = guardado;
  }
  return copia;
}

// Junta nombres en un texto: "Ana", "Ana y Pol", "Ana, Pol y Nil"
function juntarNombres(jugadores) {
  const nombres = jugadores.map((jugador) => jugador.nom);
  if (nombres.length === 1) {
    return nombres[0];
  }
  const ultimo = nombres.pop();
  return nombres.join(', ') + ' y ' + ultimo;
}

// ----- Pistas sobre cómo es un lobo (las más vagas) -----

function pistaDeLetras(lobo) {
  if (lobo.nom.length % 2 === 0) {
    return 'El nombre de uno de los lobos tiene un número PAR de letras.';
  }
  return 'El nombre de uno de los lobos tiene un número IMPAR de letras.';
}

function pistaDeInicial(lobo) {
  const inicial = lobo.nom[0].toUpperCase();
  if (inicial <= 'M') {
    return 'El nombre de uno de los lobos empieza por una letra de la A a la M.';
  }
  return 'El nombre de uno de los lobos empieza por una letra de la N a la Z.';
}

function pistaDeCasaPar(lobo) {
  if (lobo.casa % 2 === 0) {
    return 'Uno de los lobos duerme en una casa con número PAR.';
  }
  return 'Uno de los lobos duerme en una casa con número IMPAR.';
}

function pistaDeCasaMitad(lobo) {
  if (lobo.casa <= 3) {
    return 'Uno de los lobos duerme en una de las casas del 0 al 3.';
  }
  return 'Uno de los lobos duerme en una de las casas del 4 al 7.';
}

// ----- Pistas con nombres (más claras) -----

// Un grupo de sospechosos: el lobo y varios inocentes mezclados
function pistaDeSospechosos(lobo, inocentes, cuantos) {
  const otros = desordenar(inocentes).slice(0, cuantos - 1);
  const grupo = desordenar([lobo, ...otros]);
  return 'Entre ' + juntarNombres(grupo) + ' se esconde al menos un lobo.';
}

// Dos jugadores: si son del mismo bando o de bandos distintos
function pistaDeBandos(lobos, inocentes) {
  // La mitad de las veces se compara a un lobo con un inocente; la otra mitad, a dos inocentes
  if (inocentes.length >= 2 && Math.random() < 0.5) {
    const dos = desordenar(inocentes).slice(0, 2);
    return dos[0].nom + ' y ' + dos[1].nom + ' son del MISMO bando.';
  }
  const dos = desordenar([alAzar(lobos), alAzar(inocentes)]);
  return dos[0].nom + ' y ' + dos[1].nom + ' son de bandos DISTINTOS.';
}

function pistaDeInocente(inocentes) {
  return alAzar(inocentes).nom + ' no es un lobo.';
}

// Crea la pista de una noche.
//  - vivos: jugadores vivos ({ id, nom, casa })
//  - idsDeLobos: ids de los lobos
//  - noche: número de noche (1, 2, 3...). A partir de la 10 ya no se aclaran más.
//  - receptorId: quien la va a leer. Nunca sale en los nombres: ya sabe lo que es.
// Devuelve el texto, o null si no quedan lobos vivos.
function crearPista(vivos, idsDeLobos, noche, receptorId) {
  const lobos = [];
  const inocentes = [];
  for (const jugador of vivos) {
    if (jugador.id === receptorId) {
      continue;
    }
    if (idsDeLobos.includes(jugador.id)) {
      lobos.push(jugador);
    } else {
      inocentes.push(jugador);
    }
  }

  // Si el que lee es el único lobo, la pista habla de él mismo (con pistas que no dicen nombres)
  let lobo;
  let hayNombres = true;
  if (lobos.length === 0) {
    const receptor = vivos.find((jugador) => jugador.id === receptorId);
    if (!receptor || !idsDeLobos.includes(receptor.id)) {
      return null; // no quedan lobos
    }
    lobo = receptor;
    hayNombres = false;
  } else {
    lobo = alAzar(lobos);
  }

  // Escalera de pistas: cuanto más avanza la partida, más clara
  if (noche <= 1) return pistaDeLetras(lobo);
  if (noche === 2) return pistaDeInicial(lobo);
  if (noche === 3) return pistaDeCasaPar(lobo);
  if (noche === 4) return pistaDeCasaMitad(lobo);
  if (!hayNombres || inocentes.length === 0) {
    // No se pueden dar nombres: se repite una de las vagas
    return alAzar([pistaDeLetras(lobo), pistaDeInicial(lobo), pistaDeCasaPar(lobo), pistaDeCasaMitad(lobo)]);
  }
  if (noche === 5) return pistaDeSospechosos(lobo, inocentes, Math.min(5, inocentes.length + 1));
  if (noche === 6) return pistaDeBandos(lobos, inocentes);
  if (noche === 7) return pistaDeSospechosos(lobo, inocentes, Math.min(4, inocentes.length + 1));
  if (noche === 8) return pistaDeInocente(inocentes);
  if (noche === 9) return pistaDeSospechosos(lobo, inocentes, Math.min(3, inocentes.length + 1));
  // Noche 10 y siguientes: lo más claro que da el pozo
  return alAzar([pistaDeSospechosos(lobo, inocentes, Math.min(2, inocentes.length + 1)), pistaDeInocente(inocentes), pistaDeBandos(lobos, inocentes)]);
}

module.exports = { crearPista };