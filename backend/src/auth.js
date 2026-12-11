const crypto = require('crypto')

const DURACION_TOKEN_MS = 24 * 60 * 60 * 1000 // 24 h

function leerTesters() {
    const testers = new Map()
    for (const par of (process.env.TESTERS || '').split(',')) {
        const [usuario, contrasena] = par.split(':')
        if (usuario && contrasena) testers.set(usuario.trim(), contrasena.trim())
    }
    return testers
}

function secreto() {
    return process.env.TESTER_SECRET || ''
}

function firmar(texto) {
    return crypto.createHmac('sha256', secreto()).update(texto).digest('hex')
}

function igualSeguro(a, b) {
    const bufA = Buffer.from(String(a))
    const bufB = Buffer.from(String(b))
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)
}

// Devuelve un token si las credenciales son correctas, o null
function loginTester(usuario, contrasena) {
    if (!secreto()) return null
    const esperada = leerTesters().get(String(usuario ?? '').trim())
    if (!esperada || !igualSeguro(esperada, contrasena ?? '')) return null

    const datos = `${usuario}.${Date.now() + DURACION_TOKEN_MS}`
    return `${datos}.${firmar(datos)}`
}

// Devuelve el usuario tester si el token es válido, o null
function validarToken(token) {
    if (typeof token !== 'string' || !secreto()) return null
    const partes = token.split('.')
    if (partes.length !== 3) return null
    const [usuario, expira, firma] = partes
    if (!igualSeguro(firma, firmar(`${usuario}.${expira}`))) return null
    if (Number(expira) < Date.now()) return null
    return usuario
}

module.exports = { loginTester, validarToken }