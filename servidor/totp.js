// ============================================================
// VERIFICACIÓN EN DOS PASOS (TOTP, RFC 6238) — issue #30
// Funciones puras: generar y comprobar códigos de 6 dígitos, cifrar el
// secreto y crear códigos de recuperación. Sin base de datos ni HTTP.
// Solo usa node:crypto.
// ============================================================
const crypto = require('node:crypto');

const PASO_SEGUNDOS = 30;
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; // Base32 (RFC 4648)

// Claves propias para cada uso, sacadas de JWT_SECRET con HKDF: ninguna coincide
// con la que firma las sesiones y no hay que configurar más variables de entorno.
function claveDerivada(uso) {
    if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET');
    return Buffer.from(crypto.hkdfSync('sha256', process.env.JWT_SECRET, '', `dasna:${uso}`, 32));
}

function aBase32(bytes) {
    let bits = 0, valor = 0, texto = '';
    for (const b of bytes) {
        valor = (valor << 8) | b;
        bits += 8;
        while (bits >= 5) {
            texto += ALFABETO[(valor >>> (bits - 5)) & 31];
            bits -= 5;
        }
        valor &= (1 << bits) - 1;
    }
    if (bits) texto += ALFABETO[(valor << (5 - bits)) & 31];
    return texto;
}

function deBase32(texto) {
    let bits = 0, valor = 0;
    const bytes = [];
    for (const letra of texto) {
        valor = (valor << 5) | ALFABETO.indexOf(letra);
        bits += 5;
        if (bits >= 8) {
            bytes.push((valor >>> (bits - 8)) & 255);
            bits -= 8;
        }
        valor &= (1 << bits) - 1;
    }
    return Buffer.from(bytes);
}

const nuevoSecreto = () => aBase32(crypto.randomBytes(20));
const pasoDe = (ahora = Date.now()) => Math.floor(ahora / 1000 / PASO_SEGUNDOS);

// Código de 6 dígitos de un paso concreto (HMAC-SHA1 y truncado, RFC 4226)
function codigoDePaso(secreto, paso) {
    const contador = Buffer.alloc(8);
    contador.writeBigUInt64BE(BigInt(paso));
    const h = crypto.createHmac('sha1', deBase32(secreto)).update(contador).digest();
    const n = h.readUInt32BE(h[19] & 15) & 0x7fffffff;
    return String(n % 1000000).padStart(6, '0');
}

// Devuelve el paso al que corresponde el código (el actual o uno de margen a
// cada lado, por si el reloj del móvil no va en punto) o null si no vale.
function comprobarCodigo(secreto, codigo, ahora = Date.now()) {
    if (!/^\d{6}$/.test(codigo)) return null;
    const actual = pasoDe(ahora);
    for (const paso of [actual, actual - 1, actual + 1]) {
        if (crypto.timingSafeEqual(Buffer.from(codigoDePaso(secreto, paso)), Buffer.from(codigo))) return paso;
    }
    return null;
}

// El secreto se guarda cifrado (AES-256-GCM): leer la base de datos no basta para generar códigos
function cifrar(texto) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', claveDerivada('totp-secreto'), iv);
    const datos = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), datos].map((b) => b.toString('base64')).join('.');
}

function descifrar(guardado) {
    const [iv, etiqueta, datos] = guardado.split('.').map((p) => Buffer.from(p, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', claveDerivada('totp-secreto'), iv, { authTagLength: 16 });
    d.setAuthTag(etiqueta);
    return Buffer.concat([d.update(datos), d.final()]).toString('utf8');
}

// Lo que entienden las apps de códigos (Google Authenticator, Authy…)
function urlOtpauth(email, secreto) {
    return `otpauth://totp/Dasna:${encodeURIComponent(email)}?secret=${secreto}&issuer=Dasna`;
}

// 10 códigos de un solo uso con esta forma: ABCDE-FGHIJ (50 bits cada uno)
function nuevosCodigosRecuperacion() {
    return Array.from({ length: 10 }, () => {
        const c = aBase32(crypto.randomBytes(7)).slice(0, 10);
        return `${c.slice(0, 5)}-${c.slice(5)}`;
    });
}

// Quien lo escriba puede usar minúsculas, espacios o no poner el guion
const limpiarCodigo = (c) => (typeof c === 'string' ? c.toUpperCase().replace(/[\s-]/g, '') : '');
const hashCodigo = (c) => crypto.createHash('sha256').update(limpiarCodigo(c)).digest('hex');

module.exports = {
    claveDerivada, aBase32, nuevoSecreto, pasoDe, codigoDePaso, comprobarCodigo,
    cifrar, descifrar, urlOtpauth, nuevosCodigosRecuperacion, limpiarCodigo, hashCodigo
};
