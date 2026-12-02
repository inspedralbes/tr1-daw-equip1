# Backend

Servidor amb Node.js i Socket.IO.

## Execució

```bash
npm install
npm start
```

En desenvolupament, executa `npm run dev`. El servidor escolta al port `3000` per defecte; es pot canviar amb la variable d'entorn `PORT`.

## Estructura

- `src/server.js`: crea el servidor i registra els mòduls de Socket.IO.
- `src/sockets/`: gestiona els esdeveniments de les partides i del poble.
- `src/state/`: manté en memòria l'estat dels jugadors connectats.
