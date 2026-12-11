const test = require('node:test')
const assert = require('node:assert/strict')
const { loginTester, validarToken } = require('../auth')

function conEntorno(testers, secreto, fn) {
    const anterior = { TESTERS: process.env.TESTERS, TESTER_SECRET: process.env.TESTER_SECRET }
    process.env.TESTERS = testers
    process.env.TESTER_SECRET = secreto
    try {
        fn()
    } finally {
        for (const [clave, valor] of Object.entries(anterior)) {
            if (valor === undefined) delete process.env[clave]
            else process.env[clave] = valor
        }
    }
}

test('login de tester', async (t) => {
    await t.test('un token deja de valer si el usuario se quita de TESTERS', () => {
        conEntorno('tester1:clave1', 'secreto', () => {
            const token = loginTester('tester1', 'clave1')
            process.env.TESTERS = ''
            assert.equal(validarToken(token), null)
        })
    })

    await t.test('credenciales correctas devuelven un token válido', () => {
        conEntorno('tester1:clave1,tester2:clave2', 'secreto', () => {
            const token = loginTester('tester2', 'clave2')
            assert.equal(typeof token, 'string')
            assert.equal(validarToken(token), 'tester2')
        })
    })

    await t.test('usuario o contraseña incorrectos devuelven null', () => {
        conEntorno('tester1:clave1', 'secreto', () => {
            assert.equal(loginTester('tester1', 'mala'), null)
            assert.equal(loginTester('nadie', 'clave1'), null)
            assert.equal(loginTester('tester1', undefined), null)
        })
    })

    await t.test('sin TESTER_SECRET el login está desactivado', () => {
        conEntorno('tester1:clave1', '', () => {
            assert.equal(loginTester('tester1', 'clave1'), null)
        })
    })

    await t.test('admite "." en el usuario y ":" en la contraseña', () => {
        conEntorno('ana.g:a:b', 'secreto', () => {
            assert.equal(validarToken(loginTester('ana.g', 'a:b')), 'ana.g')
        })
    })

    await t.test('rechaza tokens manipulados, de otro secreto o caducados', () => {
        conEntorno('tester1:clave1', 'secreto', () => {
            const token = loginTester('tester1', 'clave1')
            const [usuario, expira, firma] = token.split('.')

            assert.equal(validarToken(`${usuario}.${Number(expira) + 1000}.${firma}`), null)
            assert.equal(validarToken(`${Buffer.from('otro').toString('base64url')}.${expira}.${firma}`), null)
            assert.equal(validarToken('basura'), null)
            assert.equal(validarToken(undefined), null)

            process.env.TESTER_SECRET = 'otro-secreto'
            assert.equal(validarToken(token), null)
            process.env.TESTER_SECRET = 'secreto'

            const datosCaducados = `${usuario}.${Date.now() - 1}`
            const crypto = require('crypto')
            const firmaCaducada = crypto.createHmac('sha256', 'secreto').update(datosCaducados).digest('hex')
            assert.equal(validarToken(`${datosCaducados}.${firmaCaducada}`), null)
        })
    })
})
