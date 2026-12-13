# Guia del mapa Tiled i Phaser

## Fitxers

El mapa actual és:

```text
frontend/public/assets/pueblo/pueblo.tmx
frontend/public/assets/pueblo/pueblo.tmj
```

- `pueblo.tmx`: fitxer editable per Tiled.
- `pueblo.tmj`: mapa JSON que Phaser realment carrega.
- Edita el TMX i exporta sempre a TMJ després.

## Eines i format

1. Instal·la Tiled 1.10 o posterior.
2. Obre `pueblo.tmx`.
3. Exporta com a **JSON map files (*.tmj *.json)** sobre `pueblo.tmj`.
4. Retorna al navegador i recarrega.

Al exportar marca **Embed tilesets** i conserva les propietats i classes.

## Capes esperades

El carregador actual llegeix noms de capa exactes. Els noms són sensibles a
majúscules i accents.

| Capa | Ús |
|---|---|
| `suelo` | Terra i bases de tiles |
| `detalles_suelo` | Decoració de terra |
| `interior` | Cama, mobles i elements interiors |
| `objetos` | Cases, arbres i objectes |
| `colisiones` | Rectangles i el·lipses de física |
| `spawns` | Entrades, llits i punts de rol |
| `zonas` | Casetes, plaça i zones de moviment |
| `interactuables` | Tablón i pozo |
| `luces` | Llum de faroles i pozo |

## Recursos de sprites

Els personatges estan dins de:

```text
frontend/public/assets/pueblo/personajes/
```

Cada personatge té 48x48 píxels i imatges `Idle`, `Walk` i `Sleep`.

Canviar constants de moviment, zoom i profunditat es fa a:

```text
frontend/src/game/constantes.js
```

## Spawn i zones

Els punts que necessita el joc tenen un nom estable i poden tenir propietats.

Exemples:

- `inicio_personaje1` ... `inicio_personaje8`
- `cama_personaje1` ... `cama_personaje8`
- `lobo_noche_1`, `lobo_noche_2`
- `reunion_1` ... `reunion_8`

Si canvies els noms, també cal actualitzar `Mapa.js`, `PuebloScene.js`,
`Votacion.js` i les constants corresponents.

## Crear col·lisions

1. Selecciona la capa `colisiones`.
2. Amb **R** dibuixa rectangles sobre el peu de l'objecte.
3. Amb **C** usa el·lipses per elements rodons.
4. Exporta el TMJ.

No posis col·lisió sobre la part superior d'un arbre o casa: el jugador ha de
poder passar-hi darrere. Col·loqueu-la al peu i al passadís.

## Objectes i profunditat

Els objectes de les capes `interior` i `objetos` tenen profunditat automàtica
basada en `y`. Si cal forçar una profunditat:

1. Selecciona l'objecte.
2. Afegeix una propietat `profundidad` de tipus int.
3. Un nombre més gran es dibuixa més a sobre.

Els valors global de profunditat estan a `constantes.js` i són:

- sòl: -2
- detalls: -1
- nit: 10000
- llum: 10001
- icones: 10002

## Interactuables

Un interactuable té un punt a `interactuables` i normalment un objecte visible
a `objetos`.

Proprietats recomanades:

| Propietat | Tipus | Exemple | Ús |
|---|---|---|---|
| `tipo` | string | `como_jugar` / `pozo` | Decideix la finestra o acció |
| `objeto` | string | `tablon` | Objecte a qui aplicar el contorn |
| `icono` | string | `icono_tablon` | Imatge flotant |
| `radio` | int | `44` | Distància d'ús |
| `texto_boton` | string | `Llegir el tauler` | Text de l'avís E |

La lògica d'ús està a `PuebloScene.usarInteractuable()` i els textos a
`game/textos.js`.

## Llum i nit

La capa `luces` conté punts que el backend no modifica. La classe `Noche` crea
l'oscuritat i les llums amb el temps de `tiempo`.

No cal afegir una llum per cada jugador. Les faroles i llums estàtiques es
posen al mapa i les dinàmiques es dibuixen amb els punts `luces`.

## Exportar i validar

Després d'exportar:

```bash
docker compose -f compose.dev.yaml up --build frontend
```

Comprova:

- que no apareguin errors 404 d'imatges a DevTools
- que les capes es carreguen amb noms exactes
- que els 8 spawn existeixen
- que les col·lisions no bloquegen les portes
- que els punts de votació coincideixen amb la plaça

## Errors habituals

| Problema | Solució |
|---|---|
| Phaser no mostra el terra | Verifica els noms de tileset i la ruta del TMJ |
| Els objectes no apareixen | Les imatges han de ser relatives al TMJ |
| `Cannot read properties of null` | Una capa esperada no existeix o té nom diferent |
| Tot es veu borros | Verifica `pixelArt: true` i les eines per píxels |
| El canvi no apareix | No has exportat el TMJ després del TMX |
| El jugador queda enganxat | Redueix la caixa de col·lisió o obre el pas |
| L'objecte queda davant | Ajusta la profunditat o la propietat `profundidad` |
