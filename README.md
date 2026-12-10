# Pixel Plaza

Joc multijugador en temps real de llops i aldeans, fet amb Vue 3, Phaser,
Socket.IO i WebRTC.

## Integrants

* Fode Konte
* Nil Díaz
* Jordi Guzmán
* Kim Zairyl
* Hugo Berea

## Nom del projecte

**Pixel Plaza** (projecte transversal TR1, Grau Superior 2 DAW, Institut Pedralbes)

## Descripció

Pixel Plaza és un joc d'estil «homes llop» ambientat en un poble virtual, amb
partides de fins a **8 jugadors**.

* La partida alterna fases de dia i nit. Els llops ataquen de nit i, durant el
  dia, el poble debat i vota per expulsar un sospitós.
* Els jugadors es mouen per una plaça i les cases del poble, i poden trobar
  pistes als elements interactius.
* El joc sincronitza les partides en temps real i incorpora veu per proximitat.

### Tecnologies

* Vue 3 i Pinia (interfície i estat)
* Phaser (món 2D)
* Socket.IO i Node.js (servidor i comunicació en temps real)
* WebRTC (veu entre jugadors)
* Docker Compose (entorn d'execució)

El projecte reutilitza codi de repositoris dels professors, entre ells
[poc-oficina-virtual](https://github.com/polprats/poc-oficina-virtual).

## Execució en desenvolupament

Amb Docker i Docker Compose, des de l'arrel del projecte:

```bash
docker compose -f compose.dev.yaml up --build
```

Obre [http://localhost:5173](http://localhost:5173). Per provar el multijugador,
obre una altra pestanya i entra amb un nom diferent. Per aturar-lo, prem `Ctrl+C`.

## Gestor de tasques

Taiga (Scrum, projecte `dawtr1_g1`):
https://tree.taiga.io/project/a24kimgalgal-dawtr1_g1/timeline

## Documentació

* [Protocol de comunicació (Socket.IO)](doc/README.md)
* [Guia del joc](doc/juego-pueblo.md)
* [Guia d'edició del mapa amb Tiled](doc/GUIA_TILED.md)
* [Documentació del backend](backend/README.md)
* [Documentació del frontend](frontend/README.md)

## URL de producció

[https://thevillage.daw.inspedralbes.cat/](https://thevillage.daw.inspedralbes.cat/)

## Estat

En desenvolupament. Treballem amb Scrum en sprints de tres setmanes.
