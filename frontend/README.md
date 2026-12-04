# Frontend

Client del joc fet amb **Vue 3**, **Phaser 4** i **Socket.IO** (amb Vite).

## Execució

Amb Docker, des de l'arrel del projecte:

```bash
docker compose -f compose.dev.yaml up
```

La web queda a `http://localhost:5173`. Per jugar, posa un nom, crea una partida
o uneix-te a una sala, tria un personatge i marca't com a llest. Per provar el
multijugador, obre una altra pestanya amb un altre nom.

En desenvolupament, el client es connecta al servidor Socket.IO al mateix host
i al port `3000`. En producció, fa servir el mateix origen que la web; configura
`VITE_SOCKET_URL` al fitxer `.env` si el servidor Socket.IO és en un altre origen.
Aquest valor es fixa en compilar el frontend:

```sh
docker compose -f compose.prod.yaml build frontend-build
```

### Servidor TURN (producció)

El desplegament de producció inclou Coturn per fer de relay de connexions WebRTC
quan els usuaris no poden connectar-se directament. Configura aquesta variable
al `.env` de l'arrel del projecte (no la pugis al repositori):

| Variable | Descripció |
|---|---|
| `TURN_SHARED_SECRET` | Secret llarg i aleatori compartit només amb el backend |

Genera'l amb `openssl rand -hex 32`. Afegeix-lo al `.env` de desplegament i
substitueix el valor d'exemple de `.env.prod.example`; si ja tens un `.env`,
integra'l sense sobreescriure'n la resta. No exposis el secret al frontend ni el
facis servir com a valor `VITE_*`.

Coturn escolta al port `3478` per UDP i TCP, i utilitza el rang UDP
`49160-49200` per retransmetre els mitjans. Obre aquests ports al tallafoc del
servidor i de la xarxa. Per iniciar només el servei:

```sh
docker compose -f compose.prod.yaml up -d coturn
```

La infraestructura de Coturn queda preparada, però l'aplicació encara necessita
que el backend generi credencials temporals a partir del secret i que el client
configuri aquests servidors a WebRTC. Aquesta part no forma part d'aquest canvi;
fins que estigui implementada, Coturn no serà utilitzat per les videotrucades.
El client també haurà de conèixer una adreça de xarxa que arribi al servidor
Coturn; no es configura mitjançant `TURN_SHARED_SECRET`.

## Proves

Executa `npm test` des de `frontend/` per provar el store de sales.

## Controls

| Tecla | Què fa |
|---|---|
| WASD / fletxes | Caminar |
| E | Llegir el tauler o mirar al pou |
| N | Fer de nit o de dia (per a tothom) |

De nit, els llops surten a la plaça i els aldeans dormen al seu llit sense poder-se moure.

## Estructura

```
src/
├── views/PlazaView.vue           pantalla del joc: uneix Phaser, la xarxa i el diàleg
├── components/PhaserCanvas.vue   pont entre Vue i Phaser
├── components/DialogoPueblo.vue  finestra del tauler i del pou
├── composables/useRealtime.js    tota la connexió amb el servidor (Socket.IO)
└── game/                         tot el que és de Phaser
    ├── PuebloScene.js            escena principal: crea les peces i mou el jugador
    ├── Mapa.js                   mapa de Tiled: terra, objectes, parets, spawns i zones
    ├── Personajes.js             fulls de sprites, animacions i quin dibuix toca
    ├── Interactuables.js         tauler i pou (contorn i icona)
    ├── Noche.js                  foscor i fanals
    ├── Multijugador.js           personatges dels altres jugadors
    ├── textos.js                 textos del tauler i del pou
    ├── constantes.js             valors fixos (velocitat, zoom...)
    ├── eventos.js                noms dels missatges entre Phaser i Vue
    └── tiled.js                  funcions per llegir dades de Tiled
```

Els recursos (mapa, imatges i personatges) són a `public/assets/pueblo/`.

## Com es comuniquen les peces

```
Phaser  ⇄  PhaserCanvas.vue  ⇄  PlazaView.vue  ⇄  useRealtime.js  ⇄  servidor
```

- **Phaser no fa servir Socket.IO.** Tot el que ve del servidor passa per `useRealtime.js`.
- Phaser i Vue es parlen amb `game.events` (`emit` per enviar, `on` per escoltar). Els noms dels missatges són a `game/eventos.js`.
- Els esdeveniments de Socket.IO estan documentats a [`doc/README.md`](../doc/README.md).

## On canviar coses

| Vull canviar... | Arxiu |
|---|---|
| La velocitat, el zoom o el zoom del llit | `src/game/constantes.js` |
| Els textos del tauler o les pistes del pou | `src/game/textos.js` |
| El mapa (parets, spawns, zones, llums) | `public/assets/pueblo/pueblo.tmx` amb Tiled i exportar a `pueblo.tmj` (vegeu [`doc/GUIA_TILED.md`](../doc/GUIA_TILED.md)) |
| El panell de la dreta | `src/views/PlazaView.vue` |

## Depurar

En mode desenvolupament, el joc es pot consultar des de la consola del navegador (F12):

```js
juego.scene.getScene('PuebloScene').jugador.x
```

Per veure les caixes de col·lisió, posar `debug: true` a `src/components/PhaserCanvas.vue`.