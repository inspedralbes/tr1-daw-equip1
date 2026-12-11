# Backend

Servidor amb Node.js i Socket.IO.

## Execució

```bash
npm install
npm start
```

En desenvolupament, executa `npm run dev`. El servidor escolta al port `3000` per defecte; es pot canviar amb la variable d'entorn `PORT`.

En producció, defineix `CORS_ORIGIN` al `.env` amb els orígens del frontend
separats per comes (per exemple, `https://thevillage.daw.inspedralbes.cat`).
En desenvolupament amb Docker, configura `DEV_CORS_ORIGIN` al `.env`; el servidor
accepta qualsevol origen només quan s'executa en mode de desenvolupament sense
`CORS_ORIGIN`.

## Proves

Executa `npm test` des de `backend/` per provar els esdeveniments de les partides
i l'estat dels jugadors i de la nit.

## Selecció de skins al lobby

Cada sala publica `skinsDisponibles` con las skins `personaje1`, `personaje2`,
`personaje3`, `personaje4`, `personaje5`, `personaje6`, `personaje7` y
`personaje8`. Cada jugador tiene un campo `skin`, que empieza
en `null`. El cliente puede comparar los campos `skin` de los jugadores para
mostrar cuáles están ocupadas.

- El cliente selecciona una skin con `partidas:elegirSkin`, enviando el nombre
  de la skin y un callback. La respuesta contiene `{ sala }` si se acepta o
  `{ error }` si ya está ocupada, no es válida o la partida ya comenzó.
- Al aceptar una selección, el servidor emite `sala:actualizada` a todos los
  integrantes de la sala.
- Al abandonar o desconectarse un jugador, se elimina de la sala y su skin queda
  libre en la actualización siguiente.

## Nombres de jugador

El servidor acepta nombres de entre 2 y 15 caracteres y los recorta antes de
guardarlos. Al unirse, compara los nombres sin distinguir mayúsculas/minúsculas
y tratando varios espacios consecutivos como uno. La unicidad es por sala; el
mismo nombre se puede usar en partidas distintas.

`partidas:crear` y `partidas:unirse` responden con `{ error }` si el nombre no
es válido (`El nombre debe tener entre 2 y 15 caracteres`) o ya está ocupado
en esa partida (`Ese nombre ya está en uso en esta partida. Elige otro.`).

## Roles de la partida

Al comenzar una partida, el servidor asigna los roles de forma aleatoria: las
partidas completas de 6 jugadores reciben 1 lobo y las de 8 reciben 2. En las
salas incompletas se asigna al menos un lobo, escalando según el tamaño de la
sala. Cada jugador recibe en privado `partida:rolAsignado` con `{ partidaId,
rol }` (`persona` o `lobo`); el rol no se publica en los datos compartidos de la
sala.

Al entrar en el mapa, el servidor vuelve a comunicar el rol privado mediante
`tuRol` (`aldeano` o `lobo`, junto con `numeroDeLobo`) para que el cliente pueda
mostrar la tarjeta inicial y ubicar a los lobos en sus spawns nocturnos. El
cambio de día/noche usa la asignación del inicio y no vuelve a sortear roles.
Además, cada licántropo recibe en privado `companerosLobo` con `{ ids }`, que
contiene los IDs de los demás licántropos conectados a esa partida. La lista se
actualiza cuando un jugador entra o sale; no se incluyen roles en los eventos
públicos de jugadores.

## Personaje en el juego

Al empezar una partida, el cliente usa la misma conexión Socket.IO de la sala y
envía `player:join`. El servidor valida la skin elegida en el lobby y asigna una
casa libre para la posición de aparición. El personaje queda incluido en
`bienvenida`, `jugadorNuevo` y `jugadorMovido`; `casa` sigue indicando dónde
aparece el jugador y `forma` si se ve como aldeano o lobo. Las casas, jugadores
y roles se mantienen separados por partida.

## Recuperación de conexión

Socket.IO conserva la sesión durante un máximo de dos minutos tras una
desconexión temporal. Durante esa ventana, el servidor aplaza la eliminación del
jugador; si la conexión se recupera, `player:join` reutiliza su estado existente,
incluidas su casa y posición. Una salida explícita sigue eliminándolo de
inmediato. La recuperación depende del estado en memoria del mismo proceso y no
cubre reinicios del servidor ni desconexiones superiores a dos minutos.

## Estructura

- `src/server.js`: crea el servidor i registra els mòduls de Socket.IO.
- `src/sockets/`: gestiona els esdeveniments de les partides i del poble.
- `src/state/`: manté en memòria l'estat dels jugadors connectats.
