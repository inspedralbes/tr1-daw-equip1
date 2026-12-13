# Protocol de comunicació

Aquest document descriu els esdeveniments de Socket.IO entre el navegador i el
backend. Els medis WebRTC viatgen directament o via Coturn; Socket.IO només
intercanvia senyalització.

## Convencions

- `client -> servidor`: el navegador envia una dada o acció.
- `servidor -> client`: un socket o una sala rep una actualització.
- Els callbacks de Socket.IO són respostes immediates i no substitueixen l'event
  de sala publicat després.
- Les dades anteriors als noms poden conservar `nom` en català/espanyol segons
  l'històric del projecte. Es considera el nom del jugador.

## Autenticació

| Esdeveniment | Direcció | Payload | Comportament |
|---|---|---|---|
| `auth:tester` | C → S | `{ usuario, contrasena }`, callback | Retorna `{ token }` o `{ error }` |

El mode es decideix quan el socket es connecta. `reconectarConToken` és necessari
per canviar entre normal i tester.

## Lobby i sales

| Esdeveniment | Direcció | Payload | Resposta |
|---|---|---|---|
| `partidas:solicitarLista` | C → S | — | Emet `partidas:lista` |
| `partidas:lista` | S → C | Array de sales públiques | Només la llista del mode normal/tester |
| `partidas:crear` | C → S | `{ titulo, max, tipo, codigo }`, `nom`, callback | Sala o `{ error }` |
| `partidas:unirse` | C → S | `{ id }` o `{ codigo }`, `nom`, callback | `{ sala }` o `{ error }` |
| `partidas:elegirSkin` | C → S | `skin`, callback | `{ sala }` o `{ error }` |
| `partidas:estadoListo` | C → S | `boolean` | Actualitza la sala |
| `partidas:comenzar` | C → S | callback | `{ ok: true }` o `{ error }` |
| `partidas:abandonar` | C → S | — | Allibera la sala i la skin |
| `sala:actualizada` | S → sala | Estat complet de la sala | Jugadors, skins i llest |
| `sala:comenzada` | S → sala | `partidaId` | Els clients naveguen a `/plaza` |
| `partida:rolAsignado` | S → jugador | `{ partidaId, rol }` | `persona` o `lobo` |

Una sala pública inclou id, títol, màxim, estat iniciat i noms. Una sala privada
només es pot trobar amb el codi. El mode normal i tester tenen lobbies separats.

## Entrada al poble

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `player:join` | C → S | — | Entra al mapa i recupera l'estat si és possible |
| `bienvenida` | S → C | Veure objecte següent | Estat inicial del jugador i els altres |
| `jugadorNuevo` | S → sala | Jugador | Nou jugador publicat a la sala |
| `jugadorMovido` | S → sala | Jugador | Posició o estat visual canviat |
| `player:move` | C → S | Veure objecte següent | Actualitza posició |
| `player:leave` | C → S | — | Abandona i allibera casa |
| `jugadorSale` | S → sala | `id` | Jugador eliminat del mapa |
| `entradaRechazada` | S → C | `{ motivo }` | No té accés o rol vàlid |
| `salaLlena` | S → C | — | No queda casa |
| `personajeNoDisponible` | S → C | — | Skin ocupada o invàlida |

`bienvenida`:

```json
{
  "miId": "socket-id",
  "miCasa": 3,
  "miPersonaje": "personaje4",
  "jugadores": [],
  "esDeNoche": false,
  "estoyMuerto": false
}
```

`player:move`:

```json
{
  "x": 560,
  "y": 392,
  "dir": "abaixo",
  "andando": true,
  "forma": "aldeano",
  "durmiendo": false
}
```

El client envia moviments com a màxim cada 80 ms i conserva l'últim estat.

## Rellotge i fases

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `tiempo` | S → sala | `{ segundos, duracion, esDeNoche, dia }` | Cada segon |
| `momento` | S → sala | `{ esDeNoche }` | Dia/nit |
| `amanecer` | S → sala | `{ muerto, porVotacion? }` | Resultat nocturn o diürn |
| `finDePartida` | S → sala | `{ ganador, lobos }` | Fi i noms dels llops |

Duracions:

- dia 1: 120 segons
- dies següents: 180 segons
- nit: 30 segons

## Votació diürna

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `votacion:fase` | S → C | `{ fase, segundos, ... }` | `dia`, `aviso`, `debate`, `votando`, `resultado`, `noche` |
| `votacion:votar` | C → S | `idVotado` o `null` | Vot o abstenció |
| `votacion:resultado` | S → sala | `{ eliminado }` | Expulsat o `null` |

Temps de votació dins del dia:

- 70 segons restants: avís (10 segons)
- 60 segons restants: debat (40 segons)
- 20 segons restants: votació (20 segons)
- empat o zero vots: no s'expulsa ningú

Un jugador viu no pot votar-se a si mateix. Els morts no voten.

## Nit i rols

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `tuRol` | S → C | `{ rol, numeroDeLobo }` | Rol privat a l'entrada |
| `companerosLobo` | S → llop | `{ ids }` | IDs privats dels companys |
| `lobo:votar` | C → S | `{ victimaId }` | Vot nocturn; `null` abstenció |
| `votos` | S → llops | Array de decisions | Estat de la votació només per llops |

La víctima només mor si tots els llops vius han votat i coincideixen.

## Pozo i pistes

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `pozo` | S → sala | `{ dia, elegido: { id, nom } }` | Anuncia qui pot mirar |
| `pozo:mirar` | C → S | callback | Retorna `{ dia, pista }` o `{ pista: null }` |

La pista no viatja a tota la sala i el seleccionat la rep per callback.

## Chat

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `chat:enviar` | C → S | Text màxim 200 chars | Envia al canal del jugador |
| `chat:mensaje` | S → jugadors | Veure objectes següents | Missatge normal o sistema |

Missatge normal:

```json
{ "canal": "vivos", "nom": "Jugador", "text": "Hola" }
```

Els vius reben `vivos`; els morts reben `muertos`. Els avisos de sistema
arriben a tota la partida.

## WebRTC i veu

| Esdeveniment | Direcció | Payload | Descripció |
|---|---|---|---|
| `voice:ice-servers` | C → S + callback | — | Configuració ICE amb credencials TURN temporals |
| `voice:offer` | C → S → destinatari | `{ to, description }` | Oferta SDP |
| `voice:answer` | C → S → destinatari | `{ to, description }` | Resposta SDP |
| `voice:ice-candidate` | C → S → destinatari | `{ to, candidate }` | Candidat ICE |
| `voice:error` | S → C | `{ codigo }` | Senyal no vàlida |

El backend afegeix `from` i rebutja destinataris fora de la partida iniciada.

## Esdeveniments només de prova

| Esdeveniment | Condició | Efecte |
|---|---|---|
| `noche:cambiar` | socket tester | Canvia dia/nit |
| `prueba:morir` | socket tester | Marca el jugador com a mort |
| `prueba:votacion` | socket tester | Porta el dia a la fase de votació |
