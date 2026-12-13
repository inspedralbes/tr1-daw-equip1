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

En desenvolupament amb Docker, el client es connecta a la URL de
`DEV_VITE_SOCKET_URL` definida al `.env`. En producció, fa servir el mateix
origen que la web; configura `VITE_SOCKET_URL` al fitxer `.env` només si
Socket.IO és en un altre origen. `VITE_SOCKET_URL` és públic i es fixa en
compilar el frontend:

```sh
docker compose -f compose.prod.yaml build frontend-build
```

### Servidor TURN (producció)

El desplegament de producció inclou Coturn per fer de relay de connexions WebRTC
quan els usuaris no poden connectar-se directament. Configura aquestes variables
al `.env` de l'arrel del projecte (no pugis el secret al repositori):

| Variable | Descripció |
|---|---|
| `TURN_SHARED_SECRET` | Secret llarg i aleatori compartit entre el backend i Coturn |
| `TURN_ICE_SERVERS` | Llista JSON amb les URL STUN/TURN accessibles als clients |
| `TURN_EXTERNAL_IP` | Mapeig d'IP pública i IP privada del contenidor Coturn (`PUBLIC_IPV4/CONTAINER_IPV4`) |

Genera'l amb `openssl rand -hex 32`. Afegeix-lo al `.env` de desplegament i
substitueix el valor d'exemple de `.env.prod.example`; si ja tens un `.env`,
integra'l sense sobreescriure'n la resta. No exposis el secret al frontend ni el
facis servir com a valor `VITE_*`.

Coturn escolta al port `3478` per UDP i TCP, i utilitza el rang UDP
`49160-49359` per retransmetre els mitjans. Obre aquests ports al tallafoc del
servidor i de la xarxa. Per iniciar només el servei:

```sh
docker compose -f compose.prod.yaml up -d coturn
```

Configura `TURN_ICE_SERVERS` amb les adreces accessibles des dels ordinadors dels
jugadors. Per exemple:

```env
TURN_ICE_SERVERS=[{"urls":"stun:turn.example.net:3478"},{"urls":["turn:turn.example.net:3478?transport=udp","turn:turn.example.net:3478?transport=tcp"]}]
```

El backend genera credencials temporals per a les URL `turn:` i les entrega al
client només quan el jugador està en una partida activa. No incloguis
`username` ni `credential` a `TURN_ICE_SERVERS`. Si Docker està darrere d'un
NAT, configura `TURN_EXTERNAL_IP` amb la IP pública del servidor i la IP privada
actual del contenidor Coturn, separades per `/` (per exemple,
`203.0.113.10/172.18.0.2`). La IP privada ha de coincidir amb la del contenidor
i mantenir-se estable; si canvia, actualitza el mapeig. El NAT i el tallafoc han
de reenviar els ports relay conservant el mateix número de port.

## Proves

Executa `npm test` des de `frontend/` per executar totes les proves de la carpeta
`src/tests/`. Aquestes proves inclouen els stores, el router, els composables i els
mòduls del joc.

## Veu per proximitat

A l'entrar a la partida, el micròfon s'activa automàticament i no hi ha cap
control per silenciar-lo. Les veus remotes s'atenuen segons la distància al
mapa: el radi màxim inicial és de 200 píxels i, a 40 píxels o menys, el volum
és complet. Aquests valors es poden ajustar a `src/game/constantes.js`.

El lobby comprova abans els permisos de càmera i micròfon, però atura les pistes
de seguida. El flux real d'àudio s'obre automàticament quan el jugador entra a
la partida.

WebRTC intenta primer establir connexions directes. Per a connexions entre
xarxes diferents, configura `TURN_ICE_SERVERS` al `.env` del servidor amb URL
STUN/TURN. El backend afegeix credencials TURN temporals abans d'enviar la
configuració al navegador. Per exemple:

```json
[{"urls":"stun:turn.example.net:3478"},{"urls":["turn:turn.example.net:3478?transport=udp","turn:turn.example.net:3478?transport=tcp"]}]
```

No incloguis credencials en aquesta variable. El navegador rep credencials
temporals generades pel backend, que comparteix `TURN_SHARED_SECRET` amb
Coturn. Si s'accedeix des d'un altre ordinador, la web ha d'estar servida per
HTTPS perquè el navegador permeti accedir al micròfon (`localhost` és una
excepció habitual).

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