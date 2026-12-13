# Backend de Pixel Plaza

## Resum

El backend és un servidor Node.js sense base de dades. Utilitza Express 5 per
al servidor HTTP i Socket.IO 4.8 per al lobby, el mapa, la votació i la
senyalització WebRTC.

## Arrencada

```bash
cd backend
npm install
npm run dev
```

El port per defecte és `3000`. Amb Docker arrel:

```bash
docker compose -f compose.dev.yaml up --build backend
```

## Entrades i sortides

El servidor crea un socket per navegador i valida el mode en el handshake.
Un token `auth.token` vàlid el converteix en tester; sense token vàlid és normal.

No hi ha REST útil per al joc: gairebé tota la comunicació usa esdeveniments
Socket.IO. Hi ha senyalització HTTP implícita via Express per als processos i CORS.

## Estructura

```text
src/server.js             Creació HTTP/Socket.IO i registre de mòduls
src/auth.js               Credencials i tokens HMAC dels testers
src/turnCredentials.js    Generació temporal de credencials TURN
src/sockets/partidas.js   Lobby, sales, skins i rols
src/sockets/pueblo.js     Poble, moviments, nit, pozo i WebRTC
src/sockets/votacion.js   Fases i recompte de votacions diürnes
src/state/jugadores.js    Jugadors, cases i posicions
src/state/noche.js        Dia/nit, rols i votacions dels llops
src/state/pistas.js       Generació de pistes del pozo
src/state/skins.js        Llista de personatges
src/tests/               Proves Node
```

## Estat en memòria

### Lobby

`partidas` és un array global del mòdul `partidas.js`. Cada partida conté:

- `id`, `titulo`, `tipo`, `codigo`, `modo`
- `max`, `admin`, `empezada`, `terminada`
- `jugadores`: id de socket, nom, skin i estat llest
- `skinsDisponibles`

### Poble

`estado.jugadores` utilitza `Map` per partida. Cada jugador té id, nom, casa,
personatge, posició, direcció, estat andant/dormint i estat mort.

Les cases disponibles i ocupades es conserven per partida. La casa és aleatòria
entre les que queden lliures i dins del màxim de la sala.

### Temps i rols

Cada partida té un `crearEstadoNoche` amb:

- primer dia: 120 segons
- altres dies: 180 segons
- nit: 30 segons
- mapa de rols per socket
- votacions de cada llop

Hi ha un `setInterval` per partida i es para quan acaba o buida.

## Regles del lobby

- El nom té entre 2 i 15 caràcters i es normalitza.
- Els noms es comparen per sala ignorant majúscules i espais múltiples.
- Només hi ha partides de 6 o 8 jugadors.
- Una partida privada requereix el codi exacte.
- Les partides normals i tester no es barregen ni apareixen a l'altre lobby.
- Les skins han de pertànyer a `skins.js` i no es poden repetir.
- Canviar de skin treu l'estat llest.
- L'amfitrió és l'únic que pot començar i tots han de tenir skin i estar llestos.
- Les partides completes de 6 tenen 1 llop i les de 8 tenen 2. Les sales
  incompletes tenen almenys 1 llop i una proporció arrodonida segons la mida.

## Cicle d'una partida

1. `partidas:comenzar` reparteix rols i marca la partida com a iniciada.
2. Cada navegador emet `player:join` per entrar al mapa.
3. El backend valida socket, rol i skin i assigna jugador/casa.
4. Comença el rellotge després del primer jugador.
5. `votacion.js` deriva les fases diürnes del rellotge central.
6. Les decisions dels llops es validen i es resolen al canvi a dia.
7. La victòria para el rellotge i marca la partida com acabada.

## Proves i victòria

- No queden llops vius: guanyen els vilatans.
- Els llops vius igualen o superen els vilatans vius: guanyen els llops.
- Quan guanya un bàndol, s'emet `finDePartida`, el rellotge s'atura i la sala
  queda marcada com acabada.

## Autenticació de testers

`TESTERS` conté `usuari:contrasenya,usuari2:contrasenya2`.
`TESTER_SECRET` firma un token HMAC amb validesa de 24 hores.

El token conté usuari codificat, caducitat i firma. Qualsevol usuari eliminat
dels tests fa que els tokens anteriors deixin de ser vàlids.

Els testers poden accedir a:

- lobby i partides separats
- tecla N per avançar fase
- tecla M per marcar-se mort
- tecla V per portar el dia a la fase de votació

Els noms i dades reals no s'han de gravar al codi ni al repositori.

## WebRTC i TURN

El backend no reenvia els medis; només valida i reenvia:

- `voice:offer`
- `voice:answer`
- `voice:ice-candidate`

Només es permet la senyalització entre sockets actius de la mateixa partida
iniciada. `voice:ice-servers` genera una configuració temporal d'ICE amb
`TURN_SHARED_SECRET`; els usuaris no reben el secret.

## Persistència i escalat

L'estat és volàtil i local al procés. Aquests casos eliminen o trenquen la partida:

- reiniciar el backend
- executar múltiples processos sense un adaptador compartit
- passar el WebSocket a un procés diferent sense sticky sessions

Una implementació persistent necessitaria Redis o una base de dades i sincronitzar
els rellotges i els sockets entre nodes.

## Variables d'entorn

| Variable | Descripció |
|---|---|
| `PORT` | Port del servidor |
| `NODE_ENV` | `development` o `production` |
| `CORS_ORIGIN` | Orígens separats per comes; obligatori en producció |
| `TESTERS` | Llista de credencials de tester |
| `TESTER_SECRET` | Secret dels tokens |
| `TURN_SHARED_SECRET` | Secret compartit Coturn |
| `TURN_ICE_SERVERS` | JSON amb servidors ICE |

## Proves

```bash
npm test
```

Les proves estan a `src/tests/*.test.js` i cobriren autenticació, timers/nit,
llistes i relació de rols, jugadors i votacions.
