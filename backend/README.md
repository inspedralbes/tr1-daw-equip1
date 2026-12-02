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

## Personaje en el juego

Al conectar el socket del pueblo, el cliente debe enviar el personaje elegido
como parámetro de conexión `personaje`, junto con `nom`. El servidor valida que
sea una skin existente y que no esté ocupada en el juego. El personaje queda
incluido en `bienvenida`, `jugadorNuevo` y `jugadorMovido`; `casa` sigue indicando
dónde aparece el jugador y `forma` sigue indicando si se ve como aldeano o lobo.
Si el personaje no es válido o ya está ocupado, el servidor emite
`personajeNoDisponible` y desconecta al cliente. Los clientes antiguos que no
envían `personaje` siguen usando el personaje asignado a su casa.

## Estructura

- `src/server.js`: crea el servidor i registra els mòduls de Socket.IO.
- `src/sockets/`: gestiona els esdeveniments de les partides i del poble.
- `src/state/`: manté en memòria l'estat dels jugadors connectats.
