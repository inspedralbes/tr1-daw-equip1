const { createHmac } = require('node:crypto')

const TURN_CREDENTIAL_LIFETIME_SECONDS = 12 * 60 * 60

function crearServidoresIce({ configuration, secret, identity, now = Date.now() }) {
  let servers
  try {
    servers = JSON.parse(configuration || '[]')
  } catch {
    throw new Error('TURN_ICE_SERVERS debe contener una lista JSON válida.')
  }

  if (!Array.isArray(servers)) {
    throw new Error('TURN_ICE_SERVERS debe ser una lista JSON.')
  }

  const servidoresTurn = servers.map((server) => {
    if (!server || typeof server !== 'object' || Array.isArray(server)) {
      throw new Error('Cada servidor ICE ha de ser un objecte.')
    }

    const urls = Array.isArray(server.urls) ? server.urls : [server.urls]
    if (urls.length === 0 || urls.some((url) => typeof url !== 'string')) {
      throw new Error('Cada servidor ICE ha d’incloure una URL o més.')
    }

    return {
      server,
      requiereCredenciales: urls.some((url) => /^turns?:/i.test(url)),
    }
  })

  if (!servidoresTurn.some(({ requiereCredenciales }) => requiereCredenciales)) {
    return servers
  }
  if (typeof secret !== 'string' || secret.length === 0) {
    throw new Error('TURN_SHARED_SECRET no está configurado.')
  }

  const expiry = Math.floor(now / 1000) + TURN_CREDENTIAL_LIFETIME_SECONDS
  const username = `${expiry}:${identity}`
  const credential = createHmac('sha1', secret).update(username).digest('base64')

  return servidoresTurn.map(({ server, requiereCredenciales }) => (
    requiereCredenciales ? { ...server, username, credential } : server
  ))
}

module.exports = { crearServidoresIce }
