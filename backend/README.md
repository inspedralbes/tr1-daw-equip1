# Backend

Servidor amb Node.js i Socket.IO.

## Execució

```bash
npm install
npm start
```

En desenvolupament, executa `npm run dev`. El servidor escolta al port `3000` per defecte; es pot canviar amb la variable d'entorn `PORT`.

## Selecció de skins al lobby

Cada sala publica `skinsDisponibles` con las skins `tu`, `marta`, `pol`, `laia`,
`iker`, `nora`, `alex` y `julia`. Cada jugador tiene un campo `skin`, que empieza
en `null`. El cliente puede comparar los campos `skin` de los jugadores para
mostrar cuáles están ocupadas.

- El cliente selecciona una skin con `partidas:elegirSkin`, enviando el nombre
  de la skin y un callback. La respuesta contiene `{ sala }` si se acepta o
  `{ error }` si ya está ocupada, no es válida o la partida ya comenzó.
- Al aceptar una selección, el servidor emite `sala:actualizada` a todos los
  integrantes de la sala.
- Al abandonar o desconectarse un jugador, se elimina de la sala y su skin queda
  libre en la actualización siguiente.

## Estructura

- `src/server.js`: crea el servidor i registra els mòduls de Socket.IO.
- `src/sockets/`: gestiona els esdeveniments de les partides i del poble.
- `src/state/`: manté en memòria l'estat dels jugadors connectats.
