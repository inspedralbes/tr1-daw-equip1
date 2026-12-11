// auth.js — Login de testers sin base de datos.
// Los usuarios están en la variable de entorno TESTERS ("usuario:contraseña,usuario2:contraseña2")
// y los tokens se firman con TESTER_SECRET. Sin TESTER_SECRET el login de tester está desactivado.

const crypto = require('crypto')

const DURACION_TOKEN_MS = 24 * 60 * 60 * 1000 // 24 h

// Convierte TESTERS en un Map usuario -> contraseña
function leerTesters() {
    const testers = new Map()
    for (const par of (process.env.TESTERS || '').split(',')) {
        // Se corta por el primer ":" para que la contraseña pueda llevar ":"
        const separador = par.indexOf(':')
        if (separador === -1) continue
        const usuario = par.slice(0, separador).trim()
        const contrasena = par.slice(separador + 1).trim()
        if (usuario && contrasena) testers.set(usuario, contrasena)
    }
    return testers
}

function secreto() {
    return process.env.TESTER_SECRET || ''
}

function firmar(texto) {
    return crypto.createHmac('sha256', secreto()).update(texto).digest('hex')
}

// Compara sin dar pistas por el tiempo que tarda (evita "timing attacks")
function igualSeguro(a, b) {
    const bufA = Buffer.from(String(a))
    const bufB = Buffer.from(String(b))
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)
}

// Devuelve un token si las credenciales son correctas, o null.
// Formato del token: usuarioEnBase64url.caducidad.firma
function loginTester(usuario, contrasena) {
    if (!secreto()) return null
    const nombre = String(usuario ?? '').trim()
    const esperada = leerTesters().get(nombre)
    if (!esperada || !igualSeguro(esperada, contrasena ?? '')) return null

    // El usuario va en base64url para que un "." en el nombre no rompa el token
    const datos = `${Buffer.from(nombre).toString('base64url')}.${Date.now() + DURACION_TOKEN_MS}`
    return `${datos}.${firmar(datos)}`
}

// Devuelve el usuario tester si el token es válido y no ha caducado, o null
function validarToken(token) {
    if (typeof token !== 'string' || !secreto()) return null
    const partes = token.split('.')
    if (partes.length !== 3) return null
    const [usuario64, expira, firma] = partes
    if (!igualSeguro(firma, firmar(`${usuario64}.${expira}`))) return null
    if (!(Number(expira) > Date.now())) return null
    // El usuario tiene que seguir en TESTERS: así quitarlo de la lista anula sus tokens
    const usuario = Buffer.from(usuario64, 'base64url').toString()
    if (!leerTesters().has(usuario)) return null
    return usuario
}

module.exports = { loginTester, validarToken }
