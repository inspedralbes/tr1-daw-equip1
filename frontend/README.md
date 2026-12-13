# Frontend de Pixel Plaza

## Resum

El frontend és una aplicació Vue 3 creada amb Vite. Combina interfícies HTML,
Pinia i Vue Router amb un joc 2D Phaser. Socket.IO gestiona el servidor i
WebRTC gestiona la veu.

## Arrencada

```bash
cd frontend
npm install
npm run dev
npm test
npm run build
```

Amb Docker des de l'arrel:

```bash
docker compose -f compose.dev.yaml up --build frontend
```

## Tecnologies

| Tecnologia | Ús |
|---|---|
| Vue 3 | Components i reactivitat |
| Vue Router 5 | Navegació i guards |
| Pinia 4 | Stores globals |
| Vite 8 | Servidor, compilació i HMR |
| Phaser 4 | Escena, mapa, física i càmera |
| Socket.IO Client | Comunicació amb el backend |
| WebRTC | Veu peer-to-peer |
| Vitest | Proves del frontend |

## Rutes

| Ruta | Vista | Requisits |
|---|---|---|
| `/` | `InicioView` | Cap |
| `/login` | `LoginView` | Cap |
| `/salas` | `SalasView` | Nom vàlid |
| `/crear` | `CrearSalaView` | Nom vàlid |
| `/lobby` | `LobbyView` | Nom i sala |
| `/plaza` i `/partida` | `PlazaView` | Nom i sala |

El guard redirigeix a `/login` si falta el nom i a `/salas` si falta una sala.

## Flux UX i wireframes

```mermaid
flowchart LR
    Entrada -->|Login normal o tester| Sales
    Sales -->|Crear| Lobby
    Sales -->|Unir-se| Lobby
    Lobby -->|Skin i llest| Espera
    Espera -->|Amfitrió inicia| Espai
    Espai -->|Dia i nit| Espai
    Espai -->|Fi o abandonar| Resultat
    Resultat --> Sales
```

### Wireframes de les vistes principals

```text
[ Entrada ]
+--------------------------------------------------+
| Nom o credencials tester                         |
| [ Usuari ] [ Contrasenya ]                       |
|                                                  |
| [ Entrar ]                   [ Continuar tester ]|
+--------------------------------------------------+

[ Lobby ]
+--------------------------------------------------+
| Sala: Nom                     Codi: 1234          |
|                                                  |
| [Skin 1] [Skin 2] [Skin 3] [Skin 4]              |
|                                                  |
| Jugadors: 3 / 6  |  Personatge  |  Estat         |
| Amfitrió: Sí     |  Skin        |  Llest         |
|                                                  |
| [ Llest ] [ Comença ] [ Abandona ]               |
+--------------------------------------------------+

[ Espai ]
+--------------------------------------------------+
| Rellotge | Rol  |  Converses  |  Configuració    |
|                                                  |
|             MAPA PHASER 2D                      |
|          Cases · plaça · exterior · pozo         |
|                                                  |
| [ Chat ] [ Vídeo ] [ Votació ] [ Sortir ]        |
+--------------------------------------------------+
```

Les pantalles presenten les següents dades i accions:

| Vista | Informació | Accions |
|---|---|---|
| Entrada | Nom o credencials, estat de validació | Entrar, triar mode |
| Sales | Sala, tipus, capacitat i estat | Crear, unir-se, actualitzar |
| Lobby | Jugadors, amfitrió, skin i estat llest | Triar skin, dispositius, llest, començar i sortir |
| Espai | Mapa, rellotge, rol, chat i veïns | Moure, parlar, usar, votar i configurar veu |
| Trucada | Vídeos i distancia entre jugadors | Activar veu/vídeo i parlar |
| Fi | Bàndol guanyador i llops | Tornar a sales |

## Stores Pinia

### `user`

Conserva nom i token tester al `localStorage`.

- `guardarUsuari`
- `guardarTester`
- `limpiarNom`
- `esTester`

### `partidas`

Conserva la llista pública i la sala actual.

- `cargarLista`
- `crear`
- `unirse`
- `elegirSkin`
- `cambiarEstadoListo`
- `comenzar`
- `abandonar`

Escolta `partidas:lista`, `sala:actualizada` i `partida:rolAsignado`.

### `chat`

Manté fins a 100 missatges i esborra el historial en abandonar `/plaza`.

### `media`

Registra permisos i selecció de càmera i dispositiu d'àudio.

## Flux de Vue i Socket.IO

Un sol socket està exportat des de `src/socket.js`. Configura la URL amb
`VITE_SOCKET_URL` i envia el token tester actual al handshake.

`reconectarConToken` actualitza el handshake i reconecta quan un usuari canvia
entre mode normal i tester.

`useRealtime()` registra els events del joc i exposa refs:

- `miId`, `miCasa`, `miPersonaje`, `miRol`
- `esDeNoche`, `tiempo`, `estoyMuerto`
- `jugadoresRemotos`, `companerosLobo`, `votosDeLosLobos`
- `pozo`, `amanecer`, `finDePartida`
- `estadoRed`, `errorEntrada`

També permet enviar moviment, chat, votació lòbica i accions de prova.

## Flux Phaser

```text
PuebloScene
   ↑↓ game.events
PhaserCanvas.vue
   ↑↓ emits i props
PlazaView.vue
   ↑↓ useRealtime
Socket.IO
```

Phaser no inicia Socket.IO directament. Només `useRealtime` conversa amb el
servidor i passa l'estat a Phaser mitjançant `PhaserCanvas`.

Els noms dels events Vue ↔ Phaser estan centralitzats a `src/game/eventos.js`.

### `PuebloScene`

Responsabilitats principals:

- crear el mapa i les col·lisions
- crear el jugador local
- aplicar moviment i animacions
- mostrar altres jugadors i fantasmes
- aplicar dia/nit i foscor
- gestionar zones i interaccions E
- transformar l'aldeà en llop només de nit
- actualitzar noms i altaveus
- dirigir la càmera i el zoom

## Esbós i zones del mapa

El mapa visual prové de `public/assets/pueblo/pueblo.tmj`, exportat des de Tiled.
La classe `Mapa` separa cada funció perquè Vue no depengui directament de
les dades de Tiled.

| Element Tiled | Ús en el joc |
|---|---|
| `suelo` i `detalles_suelo` | Renderitzat visual |
| `interior` i `objetos` | Decoració i profunditats |
| `colisiones` | Pareds i límits físics |
| `spawns` | Cases, cama i punts dels llops |
| `zonas` | Cases i canvi de zona |
| `luces` | Il·luminació i efectes nocturns |
| `interactuables` | Tabló i pozo |

```text
+----------------------------------------------------------+
| Cas 1              Exterior / carrers            Cas 2   |
|                                                          |
| Cas 8          [ Plaça central ]               Cas 3     |
|                     Tabló / votació                      |
|                                                          |
| Cas 7              [ Pozo ]                    Cas 4     |
|                                                          |
| Cas 6              Exterior                 Cas 5        |
+----------------------------------------------------------+
```

- Les cases tenen zona, cama i punt d'aparició.
- La plaça concentra els llops de nit i la teletransportació per votar de dia.
- El exterior és la zona per defecte i permet explorar i comunicar-se.
- El tabló i el pozo són objectes interactius que requereixen aproximació i `E`.
- Les parets i els objectes bloquejants provenen de la capa `colisiones`.

## Controls

| Tecla | Acció |
|---|---|
| WASD/fletxes | Moure |
| E | Usar interactuable o votar atacant |
| C | Casa/cama |
| N | Prova: dia/nit (tester) |
| M | Prova: morir (tester) |
| V | Prova: saltar a votació (tester) |

## Veu per proximitat

`useVoice` inicia el micròfon quan entra al mapa i crea una connexió RTCPeer
Connection per a cada jugador.

Com funciona:

1. Demana configuració ICE al backend.
2. Crea una connexió per peer.
3. Envia `voice:offer`, `voice:answer` i candidats via Socket.IO.
4. Estableix la connexió WebRTC.
5. Mesura distància amb les coordenades del mapa.
6. Aplica el volum: complet fins a 40 px i baixada/fade fins a 200 px.
7. Apaga el micròfon de nit per als vilatans, segons la lògica del joc.

Els valors s'ajusten a `src/game/constantes.js`:

- `DISTANCIA_VOZ_NORMAL = 40`
- `DISTANCIA_VOZ_MAXIMA = 200`

El lobby pot provar permisos però atura les pistes. L'àudio real només s'obre
després d'entrar al mapa.

### STUN/TURN

Una xarxa normal pot necessitar només STUN. En xarxes NAT/Tallafocs, configura
Coturn i `TURN_ICE_SERVERS`. El backend no comparteix el secret; afegeix
username i credential temporal a cada URL TURN.

El HTTPS és necessari fora de localhost perquè el navegador permeti micròfon i càmera.

## Interfícies principals

| Component | Responsabilitat |
|---|---|
| `PhaserCanvas` | Crear/destruir Phaser i adaptar events |
| `DialogoPueblo` | Tabló i pozo |
| `VotacionUI` | Fases diürnes i votació |
| `PanelLobos` | Decisió nocturna dels llops |
| `ChatPanel` | Missatges segons canal |
| `VideosDebate` | Vídeo local/remot |
| `RelojDelDia` | Comptador i estat dia/nit |
| `ConfigDispositivos` | Permisos i dispositius |

## Recursos i mapa

Els recursos estan a `public/assets/pueblo/`:

```text
pueblo.tmj             Mapa consumit per Phaser
pueblo.tmx             Fitxer editable amb Tiled
casas/                 Imatges de les cases
objetos/               Decoració i interacció
personajes/            Sprites i animacions
sonidos/               Música i efectes
ui/                    Rellotge i panells
tilesets/              Tilesets de sòl i mapa
```

## Proves

```bash
npm test
```

Vitest executa `src/tests/*.test.js` i cobreix router, stores, Socket.IO,
votació i veu.

## Construcció i variables

```bash
npm run build
```

`VITE_SOCKET_URL` es fixa en temps de compilació i no pot canviar sense construir
el frontend de nou.

En desenvolupament Docker, `DOCKER_DEV=true` i `VITE_SOCKET_URL` venen de la
clau `DEV_VITE_SOCKET_URL` del `.env`.

## Depuració

- Mostra les col·lisions posant `debug: true` a la configuració Arcade de Phaser.
- En desenvolupament, `window.juego` i `window.diagnostico` es publiquen al navegador.
- Exemple:

```js
juego.scene.getScene('PuebloScene').jugador.x
```
