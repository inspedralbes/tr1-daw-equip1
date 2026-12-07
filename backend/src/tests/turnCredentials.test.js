const test = require('node:test')
const assert = require('node:assert/strict')
const { createHmac } = require('node:crypto')
const { crearServidoresIce } = require('../turnCredentials')

test('genera credenciales TURN temporales compatibles con Coturn', () => {
  const secret = 'test-secret'
  const now = 1_700_000_000_000
  const servers = crearServidoresIce({
    configuration: JSON.stringify([
      { urls: 'stun:turn.example.test:3478' },
      { urls: ['turn:turn.example.test:3478?transport=udp', 'turn:turn.example.test:3478?transport=tcp'] },
    ]),
    secret,
    identity: 'socket-123',
    now,
  })

  const username = `${Math.floor(now / 1000) + 12 * 60 * 60}:socket-123`
  const credential = createHmac('sha1', secret).update(username).digest('base64')

  assert.deepEqual(servers[0], { urls: 'stun:turn.example.test:3478' })
  assert.equal(servers[1].username, username)
  assert.equal(servers[1].credential, credential)
})

test('no requiere credenciales para solo STUN', () => {
  const servers = [{ urls: 'stun:turn.example.test:3478' }]

  assert.deepEqual(crearServidoresIce({
    configuration: JSON.stringify(servers),
    secret: '',
    identity: 'socket-123',
  }), servers)
})

test('falla explícitamente si TURN está configurado sin secreto', () => {
  assert.throws(() => crearServidoresIce({
    configuration: '[{"urls":"turn:turn.example.test:3478"}]',
    secret: '',
    identity: 'socket-123',
  }), /TURN_SHARED_SECRET no está configurado/)
})
