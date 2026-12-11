# Protocol de comunicació (Socket.IO)

Document de referència dels esdeveniments del lobby i de les partides. Cal
actualitzar-lo quan canviïn els noms, la direcció o les dades d'un esdeveniment.

- **Transport:** Socket.IO per a l'estat i la senyalització; l'àudio es transmet
  entre navegadors amb WebRTC.
- **Sales:** cada partida té una sala pròpia. La partida admet 6 o 8 jugadors.
- **Convencions:** es conserven els noms dels esdeveniments tal com apareixen al
  codi. Els payloads són dades JavaScript planes, excepte els callbacks indicats.

## Lobby

| Esdeveniment | Direcció | Dades | Descripció |
|---|---|---|---|
| `partides:solicitarLista` | client → servidor | — | Demana la llista de partides públiques. |
| `partidas:lista` | servidor → clients | Llista de partides públiques. | S'emet en connectar-se i quan canvia la llista. |
| `partidas:crear` | client → servidor | `datos`, `nom` i callback | Crea una partida; el callback rep la sala o `{ error }`. |
| `partidas:unirse` | client → servidor | `datos`, `nom` i callback | Entra a una partida; el callback rep `{ sala }` o `{ error }`. |
| `partidas:elegirSkin` | client → servidor | `skin` i callback | Selecciona un personatge; la resposta conté `{ sala }` o `{ error }`. |
| `partidas:estadoListo` | client → servidor | `boolean` | Actualitza si el jugador està a punt. |
| `partidas:comenzar` | client → servidor | callback | L'amfitrió inicia la partida quan tothom està a punt. |
| `sala:actualizada` | servidor → sala | Estat de la sala | Comunica canvis de jugadors, personatges o disponibilitat. |
| `sala:comenzada` | servidor → sala | `partidaId` | Indica que la partida ha començat. |
| `partida:rolAsignado` | servidor → jugador | `{ partidaId, rol }` | Assigna el rol en privat abans d'entrar al mapa. |
| `partidas:abandonar` | client → servidor | — | Abandona la sala del lobby. |

El backend valida noms, capacitat, codis i disponibilitat dels personatges. Per
al detall de les regles del lobby, consulta el [README del backend](../backend/README.md).

## Entrada i moviment al poble

| Esdeveniment | Direcció | Dades | Descripció |
|---|---|---|---|
| `player:join` | client → servidor | — | Entra al mapa després d'haver començat la partida. |
| `bienvenida` | servidor → jugador | `{ miId, miCasa, miPersonaje, jugadores, esDeNoche, estoyMuerto }` | Estat inicial, estat de mort i jugadors de la sala. |
| `jugadorNuevo` | servidor → resta de la sala | Dades del jugador | Un jugador ha entrat al mapa. |
| `player:move` | client → servidor | `{ x, y, dir, andando, forma, durmiendo }` | Actualitza la posició i l'estat visual. |
| `jugadorMovido` | servidor → sala | Dades del jugador | Comunica un moviment o canvi d'estat. |
| `player:leave` | client → servidor | — | Surt del mapa i allibera el seu lloc. |
| `jugadorSale` | servidor → sala | `id` | Comunica que un jugador ha sortit. |
| `salaLlena` | servidor → jugador | — | No hi ha cap lloc lliure al mapa. |
| `personajeNoDisponible` | servidor → jugador | — | El personatge seleccionat no es pot utilitzar. |
| `entradaRechazada` | servidor → jugador | `{ motivo }` | No es pot entrar a la partida o recuperar la sessió. |

Les dades de cada jugador inclouen `id`, `nom`, `casa`, `personaje`, `x`, `y`,
`dir`, `andando`, `forma` i `durmiendo`; també poden incloure `muerto`.

## Fases, votacions i partida

| Esdeveniment | Direcció | Dades | Descripció |
|---|---|---|---|
| `momento` | servidor → sala | `{ esDeNoche }` | Canvia entre el dia i la nit. |
| `tiempo` | servidor → sala | Estat del rellotge de la partida | Actualitza el temps i el dia actual. |
| `votacion:fase` | servidor → sala o jugador | `{ fase, segundos, ... }` | Anuncia les fases de dia, avís, debat, votació o nit. |
| `votacion:votar` | client → servidor | `idVotado` o `null` | Vota un jugador viu o s'absté. |
| `votacion:resultado` | servidor → sala | `{ eliminado }` | Comunica el resultat de la votació del poble. |
| `lobo:votar` | client → servidor | `{ victimaId }` | Votació nocturna dels llops; `null` permet abstenir-se. |
| `votos` | servidor → llops | Llista de decisions dels llops | Mostra l'estat de la votació nocturna només als llops. |
| `amanecer` | servidor → sala | `{ muerto, porVotacion? }` | Comunica qui ha mort durant la nit o per votació. |
| `finDePartida` | servidor → sala | `{ ganador, lobos }` | Anuncia el bàndol guanyador. |
| `pozo` | servidor → sala | `{ dia, elegido: { id, nom } }` | Anuncia qui pot consultar la pista del dia. |
| `pozo:mirar` | client → servidor | Callback | Retorna la pista només al jugador seleccionat. |
| `tuRol` | servidor → jugador | `{ rol, numeroDeLobo }` | Torna a comunicar el rol en privat en entrar al mapa. |
| `companerosLobo` | servidor → llop | `{ ids }` | Identifica els altres llops de la partida. |
| `noche:cambiar` | client → servidor | — | Avança manualment la fase de dia/nit. |
| `prueba:morir` | client → servidor | — | Acció de prova per marcar el jugador com a mort. |

Les dues últimes accions són dreceres de prova. El jugador seleccionat pel pou
rep la pista mitjançant el callback de `pozo:mirar`; `pozo` només anuncia a la
sala qui pot consultar-la.

## Xat i veu

| Esdeveniment | Direcció | Dades | Descripció |
|---|---|---|---|
| `chat:enviar` | client → servidor | Text | Envia un missatge de xat de fins a 200 caràcters. |
| `chat:mensaje` | servidor → jugadors | `{ canal, nom, text }` o `{ tipo: 'sistema', text }` | Els missatges del canal `vivos` només s'envien als vius; els del canal `muertos`, només als morts. Els avisos de sistema (eliminació o sortida) arriben a tota la partida. |
| `voice:ice-servers` | client → servidor | Callback | Demana la configuració ICE de la partida activa. |
| `voice:offer` | client → servidor → jugador | `{ to, description }` | Reenvia una oferta WebRTC al destinatari. |
| `voice:answer` | client → servidor → jugador | `{ to, description }` | Reenvia la resposta WebRTC al destinatari. |
| `voice:ice-candidate` | client → servidor → jugador | `{ to, candidate }` | Reenvia un candidat ICE al destinatari. |
| `voice:error` | servidor → client | `{ codigo }` | Indica que una senyalització no és vàlida. |

En els missatges WebRTC, el servidor afegeix `from` i només reenvia senyals entre
jugadors actius de la mateixa partida. Les credencials TURN, si calen, les
genera el backend; consulta la documentació del [frontend](../frontend/README.md).

## Connexió i recuperació

Socket.IO gestiona els esdeveniments de connexió i desconnexió. Una desconnexió
temporal es pot recuperar durant un màxim de dos minuts; la recuperació depèn de
l'estat en memòria del mateix procés del servidor.
