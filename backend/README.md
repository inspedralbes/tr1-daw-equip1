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

Cada sala publica `skinsDisponibles` amb les skins `personaje1`, `personaje2`,
`personaje3`, `personaje4`, `personaje5`, `personaje6`, `personaje7` i
`personaje8`. Cada jugador té un camp `skin`, que comença amb
`null`. El client pot comparar els camps `skin` dels jugadors per
mostrar quines estan ocupades.

- El client selecciona una skin amb `partidas:elegirSkin`, enviant el nom
  de la skin i una funció de retorn. La resposta conté `{ sala }` si s'accepta o
  `{ error }` si ja està ocupada, no és vàlida o la partida ja ha començat.
- En acceptar una selecció, el servidor emet `sala:actualizada` a tots els
  integrants de la sala.
- En abandonar o desconnectar-se un jugador, se'l elimina de la sala i la seva
  skin queda lliure a l'actualització següent.

## Noms de jugador

El servidor accepta noms d'entre 2 i 15 caràcters i els retalla abans de
guardar-los. Quan un jugador s'hi uneix, compara els noms sense distingir majúscules
i minúscules i tractant diversos espais consecutius com si fossin un de sol. La
unicitat és per sala; el mateix nom es pot fer servir en partides diferents.

`partidas:crear` i `partidas:unirse` responen amb `{ error }` si el nom no
és vàlid (`El nombre debe tener entre 2 y 15 caracteres`) o ja està ocupat
en aquesta partida (`Ese nombre ya está en uso en esta partida. Elige otro.`).

## Rols de la partida

Quan comença una partida, el servidor assigna els rols de manera aleatòria: les
partides completes de 6 jugadors reben 1 llop i les de 8 en reben 2. A les sales
incompletes s'assigna almenys un llop i el nombre escala segons la mida de la
sala. Cada jugador rep en privat `partida:rolAsignado` amb `{ partidaId,
rol }` (`persona` o `lobo`); el rol no es publica a les dades compartides de la
sala.

En entrar al mapa, el servidor torna a comunicar el rol privat mitjançant
`tuRol` (`aldeano` o `lobo`, juntament amb `numeroDeLobo`) perquè el client pugui
mostrar la targeta inicial i situar els llops als seus punts d'aparició nocturns.
El canvi de dia i nit utilitza l'assignació de l'inici i no torna a sortejar els
rols. A més, cada llop rep en privat `companerosLobo` amb `{ ids }`, que
conté els identificadors dels altres llops connectats a aquesta partida. La llista
s'actualitza quan un jugador entra o surt; els esdeveniments públics de jugadors
no inclouen els rols.

## Personatge durant la partida

Quan comença una partida, el client utilitza la mateixa connexió Socket.IO de la
sala i envia `player:join`. El servidor valida la skin escollida al lobby i
assigna una casa lliure per a la posició d'aparició. El personatge queda inclòs
a `bienvenida`, `jugadorNuevo` i `jugadorMovido`; `casa` continua indicant on
apareix el jugador i `forma` si es veu com a aldeà o llop. Les cases, els jugadors
i els rols es mantenen separats per partida.

## Recuperació de la connexió

Socket.IO conserva la sessió durant un màxim de dos minuts després d'una
desconnexió temporal. Durant aquesta finestra, el servidor ajorna l'eliminació del
jugador; si la connexió es recupera, `player:join` reutilitza el seu estat existent,
incloses la casa i la posició. Una sortida explícita l'elimina immediatament.
La recuperació depèn de l'estat en memòria del mateix procés i no cobreix
reinicis del servidor ni desconnexions superiors a dos minuts.

## Estructura

- `src/server.js`: crea el servidor i registra els mòduls de Socket.IO.
- `src/sockets/`: gestiona els esdeveniments de les partides i del poble.
- `src/state/`: manté en memòria l'estat dels jugadors connectats.
