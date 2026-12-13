# Pixel Plaza / The Village

Pixel Plaza és un joc multijugador en temps real inspirat en Homes i Llops.
Fins a 6 o 8 jugadors comparteixen un poble 2D, alternen dia i nit, debaten,
voten i utilitzen WebRTC per comunicar-se per proximitat.

## Índex

- [Què és i què ofereix](#què-és-i-què-ofereix)
- [Tecnologies](#tecnologies)
- [Arquitectura](#arquitectura)
- [Flux d'una partida](#flux-duna-partida)
- [Inici ràpid](#inici-ràpid)
- [Configuració](#configuració)
- [Comandes](#comandes)
- [Docker i producció](#docker-i-producció)
- [Integració i desplegament](#integració-i-desplegament)
- [Estructura del repositori](#estructura-del-repositori)
- [Documentació detallada](#documentació-detallada)
- [Limitacions importants](#limitacions-importants)

## Què és i què ofereix

- Creació de partides públiques o privades amb 6 o 8 llocs.
- Lobby amb selecció de personatge i estat llest/no llest.
- Rols secrets: vilatans i llops, assignats aleatòriament.
- Dia, nit, debat, votació i amanecer sincronitzats pel servidor.
- Moviment en mapa 2D, col·lisions i zones del poble.
- Chat separat segons els jugadors vius i morts.
- Veu per proximitat amb WebRTC i ICE/STUN/TURN.
- Mode normal i mode de proves amb eines especials per a testers.

## Tecnologies

| Àrea | Tecnologia | Funció |
|---|---|---|
| Frontend | Vue 3 + Vite | Rutes, pantalles i components reactius |
| Estat | Pinia | Usuari, sala, chat i dispositius |
| Joc 2D | Phaser 4 | Mapa, escenes, càmera, sprites i física Arcade |
| Temps real | Socket.IO 4 | Lobby, moviment, estat i senyalització |
| Àudio | WebRTC | Veus peer-to-peer |
| Relay | Coturn | STUN/TURN quan una connexió directa no és possible |
| Backend | Node.js + Express 5 | Servidor HTTP i distribució del frontend |
| Contenidors | Docker Compose | Entorns de desenvolupament i producció |
| Proves | Node test + Vitest | Unitats i integració bàsica |

## Arquitectura

```mermaid
flowchart LR
    U[Navegador] --> V[Vue Router]
    V --> ST[Stores Pinia]
    ST --> RT[useRealtime / socket.io-client]
    U --> P[PhaserCanvas]
    P <--> PS[PuebloScene]
    RT <--> S[Socket.IO Server]
    PS --> RT
    S --> B[Node.js backend]
    B --> M[Estat en memòria]
    RT <--> W[WebRTC]
    W <--> C[Coturn]
```

### Responsabilitats

- **Vue** controla navegació, formularis, stores i interfícies HTML.
- **Phaser** controla el mapa, la càmera, el moviment i els sprites.
- **useRealtime** tradueix esdeveniments Socket.IO a refs Vue.
- **PhaserCanvas** és l'adaptador entre Vue i els events de Phaser.
- **Socket.IO** és l'autoritat per al lobby i la sincronització del joc.
- **El backend** assigna cases i rols, valida accions i genera l'estat de les fases.
- **WebRTC** transporta l'àudio; Socket.IO només intercanvia senyalització i ICE.
- **Coturn** serveix de relay quan NAT o tallafocs impedeixen una connexió directa.

## Flux d'una partida

1. L'usuari entra amb un nom o amb credencials de tester.
2. Veu les partides disponibles del seu mode i en crea o entra a una.
3. L'amfitrió tria 6 o 8 jugadors i publica un codi si és privada.
4. Cada jugador tria una skin i marca que està llest.
5. L'amfitrió comença quan tots tenen skin i estan llestos.
6. El backend assigna aleatoriament els rols i envia el rol només al jugador corresponent.
7. Cada jugador entra al mapa; el backend li assigna una casa i un lloc lliure.
8. Cada dia dura 120 segons el primer dia i 180 segons els següents.
9. Cada nit dura 30 segons. Els llops poden triar una víctima.
10. Els llops maten només si tots els llops vius acorden la mateixa víctima.
11. Les votacions diürnes passen per avís, debat i votació d'expulsió.
12. Guanyen els vilatans quan no queda cap llop viu. Guanyen els llops quan els
    seus vius són igual o més que els vilatans vius.

## Inici ràpid

Cal tenir Docker i Docker Compose disponibles.

```bash
# Des de l'arrel
docker compose -f compose.dev.yaml up --build
```

Obre <http://localhost:5173>. Per provar el multijugador, obre diverses pestanyes
en navegadors o perfils diferents i utilitza noms diferents.

Si no vols Docker:

```bash
# Terminal 1
cd backend
npm install
npm run dev

# Terminal 2
cd frontend
npm install
npm run dev
```

## Configuració

Els exemples es troben a `.env.example` i `.env.prod.example`.

| Variable | Ús |
|---|---|
| `BACKEND_PORT` | Port intern i publicat del backend |
| `BACKEND_HOST_PORT` | Port de desenvolupament publicat a localhost |
| `FRONTEND_PORT` | Port de desenvolupament del frontend |
| `DEV_CORS_ORIGIN` | Orígens acceptats pel backend en desenvolupament |
| `DEV_VITE_SOCKET_URL` | URL Socket.IO usada pel frontend en desenvolupament |
| `CORS_ORIGIN` | Origen permès en producció |
| `VITE_SOCKET_URL` | URL Socket.IO en producció; buit = mateix origen |
| `TESTERS` | Credencials `usuari:contrasenya` separades per comes |
| `TESTER_SECRET` | Secret HMAC dels tokens de tester |
| `TURN_SHARED_SECRET` | Secret compartit amb Coturn |
| `TURN_ICE_SERVERS` | Llista JSON de servidors STUN/TURN |
| `TURN_EXTERNAL_IP` | IP pública/IP privada del contenidor Coturn |

No publiquis mai `TESTER_SECRET`, `TURN_SHARED_SECRET` ni credencials reals.
Les variables `VITE_*` es compilen al frontend i, per tant, són públiques.

## Comandes

```bash
# Backend
cd backend
npm test
npm run dev
npm start

# Frontend
cd frontend
npm test
npm run dev
npm run build
npm run preview
```

## Docker i producció

Desenvolupament:

```bash
docker compose -f compose.dev.yaml up --build
docker compose -f compose.dev.yaml down
```

Producció:

```bash
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml ps
docker compose -f compose.prod.yaml logs -f backend
```

El frontend de producció es compila en un contenidor i es copiat a `frontend/dist`.
El backend serveix el procés Node i la configuració CORS/Coturn. El contenidor
Coturn publica UDP/TCP 3478 i el rang relay UDP 49160-49359.

## Integració i desplegament

- `integrate.yml` valida `dev`: instal·la dependències, prova backend i frontend
  i construeix el frontend abans de fer un merge en `main`.
- `deploy.yml` prova i construeix en GitHub Actions i després desplega per SSH.
- El servidor ha de tenir el repositori a `/opt/thevillage`, Git a `main` i Docker.
- Els secrets esperats són `SERVER_HOST`, `SERVER_USER` i `SERVER_PASSWORD`.

## Estructura del repositori

```text
backend/src/       Servidor, autenticació i estat en memòria
backend/src/sockets/    Esdeveniments de lobby, mapa i votacions
frontend/src/views/     Pàgines Vue i navegació
frontend/src/components/ Interfícies HTML i pont amb Phaser
frontend/src/stores/    Estat Pinia
frontend/src/composables/ Socket, veu i dispositius
frontend/src/game/      Escena, mapa Tiled i WebRTC del joc
frontend/public/assets/ Recursos gràfics, mapa i sons
doc/                   Protocol i guies tècniques
.github/workflows/      Validació i desplegament
compose.dev.yaml       Entorn Docker de desenvolupament
compose.prod.yaml      Imatges i serveis de producció
```

## Documentació detallada

- [Protocol complet de Socket.IO](doc/README.md)
- [Funcionament del joc i dels rols](doc/juego-pueblo.md)
- [Edició i exportació del mapa Tiled](doc/GUIA_TILED.md)
- [Backend i estat del servidor](backend/README.md)
- [Frontend, Pinia, Phaser i WebRTC](frontend/README.md)

## Limitacions importants

- El lobby i totes les partides són in-memory; reiniciar el backend els elimina.
- No hi ha persistència amb base de dades.
- Una sola instància backend és necessària perquè els Map i timers siguin compartits.
- La recuperació temporal de Socket.IO és màxima 2 minuts i només dins del mateix procés.
- Els ports 3478 i el rang UDP 49160-49359 han d'estar oberts per a Coturn.
- El micròfon requereix permisos i normalment HTTPS fora de localhost.
