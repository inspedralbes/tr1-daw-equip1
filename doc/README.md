# Protocol de comunicació

Aquest document descriu els esdeveniments de Socket.IO entre el navegador i el
backend. Els medis WebRTC viatgen directament o via Coturn; Socket.IO només
intercanvia senyalització.

## Arquitectura de desplegament

```mermaid
flowchart LR
    Browser1[Navegador jugadora 1]
    Browser2[Navegador jugadora 2]
    Proxy[Proxy HTTPS invers]

    subgraph Docker Compose
        Frontend[Frontend-build<br/>Vite]
        Backend[Backend<br/>Express + Socket.IO]
        Coturn[Coturn<br/>STUN/TURN]
    end

    Browser1 -->|Assets i WebSocket| Proxy
    Browser2 -->|Assets i WebSocket| Proxy
    Proxy --> Backend
    Frontend -->|Genera frontend/dist| Backend
    Browser1 <-->|Àudio WebRTC| Coturn
    Browser2 <-->|Àudio WebRTC| Coturn
    Browser1 <-->|Senyalització SDP i ICE| Backend
    Browser2 <-->|Senyalització SDP i ICE| Backend
```

En desenvolupament, Docker Compose executa els contenidors `frontend` i
`backend` amb ports separats. En producció, `frontend-build` genera els assets
estàtics i `backend` els serveix juntament amb Socket.IO i les credencials TURN.
Coturn proporciona STUN/TURN quan una xarxa impedeix una connexió P2P directa.

## Integració Vue i Phaser

L'aplicació separa la interfície Reactiva i el motor de joc:

```mermaid
flowchart LR
    Vue[Vistes i components Vue]
    Pinia[Stores Pinia]
    Realtime[useRealtime]
    Socket[Client Socket.IO]
    PhaserCanvas[Adaptador PhaserCanvas]
    GameEvents[Bus game.events]
    Scene[PuebloScene]

    Vue --> Pinia
    Vue --> Realtime
    Realtime --> Socket
    Vue --> PhaserCanvas
    PhaserCanvas --> GameEvents
    GameEvents --> Scene
    Scene --> GameEvents
    GameEvents --> PhaserCanvas
    PhaserCanvas --> Vue
```

- `useRealtime` gestiona els esdeveniments Socket.IO i exposa refs a Vue.
- Pinia gestiona el nom, la sala, el chat i les preferències de medis.
- `PhaserCanvas` crea i destrueix el motor i actua com a adaptador.
- `PuebloScene` genera i gestiona el món, però no obre el socket directament.
- `game.events` i `src/game/eventos.js` centralitzen els events entre Vue i
  Phaser: entrada al mapa, rol, moment dia/nit, mort, votació i zona.

## Convencions

- `client -> servidor`: el navegador envia una dada o acció.
- `servidor -> client`: un socket o una sala rep una actualització.
- Els callbacks de Socket.IO són respostes immediates i no substitueixen l'event
  de sala publicat després.
- Les operacions amb callback retornen els errors amb `{ error: "Missatge en català" }`.
- Els missatges d'error són per mostrar a l'usuari; no s'han d'utilitzar per
  decidir lògica ni per comparar cadenes al client.
- Els errors tècnics es registren al servidor, però no s'envien al navegador.
- Els esdeveniments d'error existents, com `entradaRechazada` i `voice:error`,
  mantenen el seu payload actual per compatibilitat.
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
| `voice:ice-servers` | C → S + callback | — | Retorna `{ iceServers }` o `{ error }` amb un missatge segur en català |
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
