# Pixel Plaza

<div align="center">

<img src="frontend/public/assets/pueblo/fondo-pueblo.jpg" alt="Pixel Plaza" width="100%">

<br>

**Una experiència multijugador de deducció social, construïda per a jugadors i navegador.**

<br>

<a href="https://thevillage.daw.inspedralbes.cat/">
  <img src="https://img.shields.io/badge/PRODUCCIÓ-Juga%20ara-28a745?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Aplicació en producció">
</a>
<a href="https://tree.taiga.io/project/a24kimgalgal-dawtr1_g1/timeline">
  <img src="https://img.shields.io/badge/TAIGA-Gestió%20Scrum-7a74c4?style=for-the-badge&logo=taiga&logoColor=white" alt="Taiga">
</a>
<a href="doc/README.md">
  <img src="https://img.shields.io/badge/DOCUMENTACIÓ-Llegeix--ho-2f80ed?style=for-the-badge&logo=readthedocs&logoColor=white" alt="Documentació">
</a>

<br><br>

<img src="https://img.shields.io/badge/Frontend-Vue%203%20%2B%20Vite-42b883?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3">
<img src="https://img.shields.io/badge/Joc-Phaser%204-7952b3?style=flat-square&logo=phaser&logoColor=white" alt="Phaser 4">
<img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js">
<img src="https://img.shields.io/badge/Temps%20real-Socket.IO-010101?style=flat-square&logo=socketdotio&logoColor=white" alt="Socket.IO">
<img src="https://img.shields.io/badge/Veu-WebRTC-orange?style=flat-square&logo=webrtc&logoColor=white" alt="WebRTC">
<img src="https://img.shields.io/badge/Desplegament-Docker-2496ed?style=flat-square&logo=docker&logoColor=white" alt="Docker">

</div>

---

##  Descripció

> **Pixel Plaza** converteix el clàssic joc de deducció social en una experiència
> visual cooperativa amb mapa 2D, comunicació per veu i sincronització en temps real.

Fins a **6 o 8 jugadors** comparteixen un poble, alternen entre dia i nit,
col·laboren, debaten i voten mentre intenten descobrir els llops abans que siguin
majoria.

<table>
  <tr>
    <td width="33%" align="center">
      <strong>Cicles dinàmics</strong><br>
      Dia, nit, debat i votació sincronitzats per servidor.
    </td>
    <td width="33%" align="center">
      <strong>Poble 2D</strong><br>
      Moviment, col·lisions, cases i zones interactives.
    </td>
    <td width="33%" align="center">
      <strong>Veu per proximitat</strong><br>
      Comunicació WebRTC condicionada per la distància.
    </td>
  </tr>
</table>

## Contingut

- [Característiques](#característiques)
- [Tecnologies](#tecnologies)
- [Arquitectura](#arquitectura)
- [Com funciona una partida](#com-funciona-una-partida)
- [Inici ràpid](#inici-ràpid)
- [Configuració](#configuració)
- [Comandes disponibles](#comandes-disponibles)
- [Docker i producció](#docker-i-producció)
- [CI i desplegament](#ci-i-desplegament)
- [Disseny UX/UI i flux d'usuari](#disseny-uxui-i-flux-dusuari)
- [Espai i zones de Phaser](#espai-i-zones-de-phaser)
- [Estructura del repositori](#estructura-del-repositori)
- [Documentació](#documentació)
- [Integrants](#integrants)
- [Gestor de tasques](#gestor-de-tasques)
- [Limitacions conegudes](#limitacions-conegudes)

## Característiques

- Partides públiques i privades amb 6 o 8 places.
- Lobby amb selecció d'avatar i estat de preparació.
- Repartiment secret de rols entre vilatans i llops.
- Cicles sincronitzats de dia, nit, debat i votació.
- Mapa 2D amb moviment, col·lisions i zones interactives.
- Xat diferenciat per a jugadors vius i eliminats.
- Veu per proximitat mitjançant WebRTC i servidors STUN/TURN.
- Recuperació temporal de jugadors desconnectats.
- Mode de proves per a les credencials de tester.

## Tecnologies

| Àrea | Tecnologia | Responsabilitat |
|---|---|---|
| Interfície | Vue 3 + Vite | Navegació, pantalles i components |
| Estat | Pinia | Sessió, sala, chat i dispositius |
| Joc 2D | Phaser 4 | Mapa, escenes, càmera, sprites i física Arcade |
| Temps real | Socket.IO 4 | Lobby, moviment, sincronització i senyalització |
| Comunicació per veu | WebRTC | Àudio peer-to-peer per proximitat |
| Relay de veu | Coturn | STUN/TURN quan no és possible una connexió directa |
| Backend | Node.js + Express 5 | API HTTP i distribució del frontend |
| Contenidors | Docker Compose | Entorns de desenvolupament i producció |
| Qualitat | Node test + Vitest | Proves del backend i del frontend |

## Arquitectura

```mermaid
flowchart LR
    Browser[Navegador] --> Vue[Vue 3 i Vue Router]
    Vue --> Pinia[Stores Pinia]
    Pinia --> Realtime[Socket.IO client]
    Browser --> Phaser[Phaser 4]
    Phaser --> Scene[PuebloScene]
    Scene --> Realtime
    Realtime <--> Socket[Socket.IO server]
    Socket <--> Backend[Node.js i Express]
    Backend --> State[Estat en memòria]
    Browser <-->|Senyalització i ICE| Socket
    Browser <-->|Àudio P2P| WebRTC
    WebRTC <--> Coturn[Coturn relay]
```

### Responsabilitats principals

- **Vue** gestiona les pàgines, els formularis i la interfície HTML.
- **Phaser** controla el mapa, el personatge, la càmera i les col·lisions.
- **Pinia** concentra l'estat compartit de la sessió i les funcionalitats de veu.
- **Socket.IO** és l'autoritat per al lobby i la sincronització del joc.
- **El backend** assigna rols i cases, valida accions i gestiona les fases.
- **WebRTC** transporta l'àudio; Socket.IO només s'encarrega de la senyalització.
- **Coturn** permet la comunicació quan la xarxa impedeix una connexió directa.

### Desplegament amb Docker

```mermaid
flowchart LR
    Browser[Navegador] -->|HTTPS i assets| Backend[Backend Express]
    Browser -->|Socket.IO| Backend
    Browser -->|ICE i senyalització| Backend
    Browser <-->|Àudio WebRTC| Coturn[Coturn STUN/TURN]
    Backend -->|Estat de lobby i partida| Memory[Memòria del procés]

    subgraph Docker Compose
        FrontendBuild[Frontend-build<br/>Vite]
        Backend
        Coturn
    end

    FrontendBuild -->|frontend/dist| Backend
```

En desenvolupament, Docker Compose publica el frontend i el backend amb ports
separats. En producció, el contenidor `frontend-build` genera `frontend/dist`
i el backend Express serveix el frontend i el WebSocket. Coturn publica els
ports 3478 i el rang UDP 49160-49359.

## Com funciona una partida

1. L'usuari entra amb un nom o unes credencials de tester.
2. Crea una partida o s'uneix a una sala pública o privada.
3. Tria una skin única i marca que està llest.
4. L'amfitrió inicia la partida quan tots els jugadors compleixen les condicions.
5. El servidor assigna els rols i els envia exclusivament a cada jugador.
6. Els jugadors entren al mapa i reben una casa disponible.
7. Durant el dia poden moure's, parlar i participar en el debat i la votació.
8. Durant la nit només els llops poden triar la víctima.
9. La partida acaba quan els vilatans eliminen tots els llops o quan els llops
   igualen o superen en nombre els vilatans vius.

## Disseny UX/UI i flux d'usuari

```mermaid
flowchart TD
    A[Entrada] --> B{Nom o tester?}
    B -->|Nom normal| C[Lista de sales]
    B -->|Credencials tester| C
    C --> D[Crear sala]
    C --> E[Unir-se a una sala]
    D --> F[Lobby]
    E --> F
    F --> G[Tria skin i dispositius]
    G --> H[Marca llest]
    H --> I{Amfitrió i tots a punt?}
    I -->|No| H
    I -->|Sí| J[Espai 2D]
    J --> K[Dia i nit]
    K --> L{Fi de partida?}
    L -->|No| K
    L -->|Sí| M[Resultat]
    M --> N[Volver a sales]
    J -->|Abandonar| N
```

### Wireframes principals

| Pantalla | Informació visible | Accions principals |
|---|---|---|
| Entrada | Nom o accés tester, validacions i avisos | Entrar, activar mode tester |
| Sales | Partides disponibles, estat i mida | Crear, unir-se i actualitzar |
| Creació | Títol, tipus, codi i capacitat | Crear sala, tornar |
| Lobby | Llista de jugadors, skins, llest i amfitrió | Triar skin, activar dispositius, marcar llest, començar o sortir |
| Espai | Mapa, personatge, altres jugadors, rellotge i chat | Moure, usar objectes, parlar i gestionar veu |
| Trucada i debat | Vídeos, audio, votació i estat per proximitat | Unir-se a veu, debatre i votar |
| Resultat | Equip guanyador i llops revelats | Tornar a sales o jugar una altra partida |

## Espai i zones de Phaser

El mapa Tiled defineix les col·lisions, els spawns, les zones i els objectes
interactius. Les accions disponibles depenen de la zona i del moment del joc.

| Zona | Comportament |
|---|---|
| `casa_*` | Retorna el jugador a la seva casa i permet el zoom o l'estat a la cama |
| `plaza` | Punt central, arribada nocturna dels llops i teletransport de la votació diürna |
| `exterior` | Zona de pas i exploració quan no es detecta cap zona específica |
| Tabló | Interactuable amb `E`; obre les instruccions i l'estat del poble |
| Pozo | Interactuable amb `E`; només el jugador elegit pot consultar la pista |
| Cama | Els vilatans vius queden allí i sense moviment durant la nit |

Les imatges i capes utilitzades són `pueblo.tmj`, `interior`, `objetos`,
`colisiones`, `spawns`, `zonas`, `luces` i `interactuables`.

## Inici ràpid

### Amb Docker

Cal tenir Docker i Docker Compose disponibles.

```bash
docker compose -f compose.dev.yaml up --build
```

Obre [http://localhost:5173](http://localhost:5173).

Per provar el multijugador, obre diverses pestanyes o perfils i entra amb noms
diferents.

### Sense Docker

```bash
# Terminal 1: backend
cd backend
npm install
npm run dev

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

## Configuració

Els exemples de configuració es troben a `.env.example` i `.env.prod.example`.

| Variable | Descripció |
|---|---|
| `BACKEND_PORT` | Port intern del backend |
| `BACKEND_HOST_PORT` | Port publicat del backend en desenvolupament |
| `FRONTEND_PORT` | Port publicat del frontend en desenvolupament |
| `DEV_CORS_ORIGIN` | Orígens acceptats per CORS en desenvolupament |
| `DEV_VITE_SOCKET_URL` | URL de Socket.IO usada pel frontend de desenvolupament |
| `CORS_ORIGIN` | Origen permès en producció |
| `VITE_SOCKET_URL` | URL de Socket.IO en producció; buit utilitza el mateix origen |
| `TESTERS` | Credencials `usuari:contrasenya` separades per comes |
| `TESTER_SECRET` | Secret HMAC dels tokens de tester |
| `TURN_SHARED_SECRET` | Secret compartit amb Coturn |
| `TURN_ICE_SERVERS` | Llista JSON de servidors STUN/TURN |
| `TURN_EXTERNAL_IP` | IP pública i IP privada del contenidor Coturn |

No publiquis mai secrets reals ni credencials de tester. Les variables `VITE_*`
queden compilades al frontend i, per tant, són públiques.

## Comandes disponibles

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

### Entorn de desenvolupament

```bash
docker compose -f compose.dev.yaml up --build
docker compose -f compose.dev.yaml down
```

### Entorn de producció

```bash
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml ps
docker compose -f compose.prod.yaml logs -f backend
```

La configuració de producció compila el frontend i executa el backend i Coturn
amb Docker Compose. Coturn publica UDP/TCP 3478 i el rang de relay
UDP 49160-49359.

### URL de producció

**[https://thevillage.daw.inspedralbes.cat/](https://thevillage.daw.inspedralbes.cat/)**

## CI i desplegament

- `integrate.yml` valida les modificacions dirigides a `dev`, executant les
  proves del backend i del frontend i construint el frontend abans del merge.
- `deploy.yml` valida i construeix el projecte amb GitHub Actions i desplega
  l'aplicació per SSH.
- El servidor ha de tenir el repositori a `/opt/thevillage`, Git a `main` i
  Docker disponible.
- Els secrets de GitHub Actions necessaris són `SERVER_HOST`, `SERVER_USER` i
  `SERVER_PASSWORD`.

## Estructura del repositori

```text
backend/src/                  Servidor, autenticació i estat en memòria
backend/src/sockets/          Esdeveniments de lobby, mapa i votacions
frontend/src/views/           Pàgines i navegació Vue
frontend/src/components/      Interfícies i pont amb Phaser
frontend/src/stores/          Estat Pinia
frontend/src/composables/     Socket, veu i dispositius
frontend/src/game/            Escena, mapa Tiled i WebRTC
frontend/public/assets/       Recursos gràfics, mapa i sons
doc/                          Protocol i guies tècniques
.github/workflows/            Integració i desplegament
compose.dev.yaml              Entorn Docker de desenvolupament
compose.prod.yaml             Serveis i configuració de producció
```

## Documentació

- [Protocol de Socket.IO](doc/README.md)
- [Funcionament del joc i dels rols](doc/juego-pueblo.md)
- [Edició i exportació del mapa Tiled](doc/GUIA_TILED.md)
- [Backend i estat del servidor](backend/README.md)
- [Frontend, Pinia, Phaser i WebRTC](frontend/README.md)

## Integrants

- Fode Konte
- Nil Díaz
- Jordi Guzmán
- Kim Zairyl
- Hugo Berea

## Gestor de tasques

**Taiga — Scrum, projecte `dawtr1_g1`:**
<https://tree.taiga.io/project/a24kimgalgal-dawtr1_g1/timeline>

## Limitacions conegudes

- El lobby i les partides es mantenen en memòria; reiniciar el backend els elimina.
- No existeix persistència amb una base de dades.
- És necessària una sola instància del backend perquè els Map i els temporitzadors
  siguin compartits.
- La recuperació temporal té una finestra màxima de dos minuts i depèn del procés
  del backend.
- Els ports de Coturn i el rang UDP de relay han d'estar accessibles.
- El microfon requereix permisos i normalment HTTPS fora de localhost.
