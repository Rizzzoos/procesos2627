const test = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-solo-para-pruebas';
const totp = require('./totp.js');
const datos = require('./datos.js');

// Una sola cuenta en memoria: estas pruebas no usan la base de datos.
// La cuenta imita lo que hacen las consultas de datos.js.
const EMAIL = 'ana@ejemplo.com';
let cuenta;
datos.buscarPorEmail = async (email) => (email === EMAIL ? { ...cuenta } : null);
datos.guardarTotpPendiente = async (_, secreto) => (cuenta.totpActivo ? null : Object.assign(cuenta, { totpPendiente: secreto }));
datos.activarTotp = async (_, secreto, paso, hashes) => {
    if (cuenta.totpActivo || cuenta.totpPendiente !== secreto) return null;
    return Object.assign(cuenta, { totpActivo: true, totpSecreto: secreto, totpUltimoPaso: paso, totpRecuperacion: hashes, totpPendiente: undefined });
};
datos.gastarPasoTotp = async (_, paso) => (cuenta.totpUltimoPaso < paso ? Object.assign(cuenta, { totpUltimoPaso: paso }) : null);
datos.gastarCodigoRecuperacion = async (_, hash) => {
    if (!cuenta.totpRecuperacion.includes(hash)) return null;
    cuenta.totpRecuperacion = cuenta.totpRecuperacion.filter((h) => h !== hash);
    return cuenta;
};
datos.quitarTotp = async () => Object.assign(cuenta, { totpActivo: false, totpSecreto: undefined, totpRecuperacion: undefined });

// El límite por cuenta vive en api.js: se vuelve a cargar para que cada prueba empiece de cero
async function conServidor(prueba) {
    delete require.cache[require.resolve('./api.js')];
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api', require('./api.js').crearRouter());
    const servidor = app.listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    const pedir = async (metodo, ruta, cuerpo, cookie) => {
        const res = await fetch(`http://127.0.0.1:${servidor.address().port}/api${ruta}`, {
            method: metodo,
            headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
            body: cuerpo ? JSON.stringify(cuerpo) : undefined
        });
        const puesta = res.headers.get('set-cookie');
        return { estado: res.status, cookie: puesta && puesta.split(';')[0], ...(await res.json()) };
    };
    try {
        await prueba(pedir);
    } finally {
        servidor.close();
    }
}

const CLAVE = 'una-clave-larga';
async function cuentaCon2fa() {
    const secreto = totp.nuevoSecreto();
    cuenta = {
        email: EMAIL, rol: 'usuario', confirmada: true, password: await bcrypt.hash(CLAVE, 4),
        totpActivo: true, totpSecreto: totp.cifrar(secreto), totpUltimoPaso: 0,
        totpRecuperacion: [totp.hashCodigo('ABCDE-FGHIJ')]
    };
    return secreto;
}
const ahora = (secreto) => totp.codigoDePaso(secreto, totp.pasoDe());

test('Verificación en dos pasos (issue #30)', async (t) => {
    await t.test('TOTP 1: da los códigos de ejemplo del RFC 6238', () => {
        const secreto = totp.aBase32(Buffer.from('12345678901234567890'));
        // El RFC los da con 8 cifras; con 6 son las 6 últimas
        for (const [segundos, codigo] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) {
            assert.strictEqual(totp.codigoDePaso(secreto, Math.floor(segundos / 30)), codigo);
        }
    });

    await t.test('TOTP 2: vale el código actual y uno de margen, no uno de hace dos pasos', () => {
        const secreto = totp.nuevoSecreto();
        const t0 = 1800000000000;
        const paso = totp.pasoDe(t0);
        for (const p of [paso - 1, paso, paso + 1]) assert.strictEqual(totp.comprobarCodigo(secreto, totp.codigoDePaso(secreto, p), t0), p);
        assert.strictEqual(totp.comprobarCodigo(secreto, totp.codigoDePaso(secreto, paso - 2), t0), null);
        assert.strictEqual(totp.comprobarCodigo(secreto, '12345', t0), null);
    });

    await t.test('TOTP 3: el secreto se guarda cifrado y no se puede manipular', () => {
        const cifrado = totp.cifrar('SECRETO');
        assert.ok(!cifrado.includes('SECRETO'));
        assert.strictEqual(totp.descifrar(cifrado), 'SECRETO');
        const partes = cifrado.split('.');
        partes[2] = Buffer.from('OTRACOS').toString('base64');
        assert.throws(() => totp.descifrar(partes.join('.')));
    });

    await t.test('TOTP 4: activar pide un código válido, y después el login ya no abre sesión solo con la contraseña', async () => {
        cuenta = { email: EMAIL, rol: 'usuario', confirmada: true, password: await bcrypt.hash(CLAVE, 4) };
        await conServidor(async (pedir) => {
            const { cookie } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            const { secreto, url } = await pedir('POST', '/2fa/iniciar', {}, cookie);
            assert.ok(url.startsWith('otpauth://totp/Dasna:') && url.includes(secreto));
            assert.strictEqual((await pedir('POST', '/2fa/confirmar', { codigo: 'nada' }, cookie)).estado, 400);
            assert.ok(!cuenta.totpActivo);
            const { codigos } = await pedir('POST', '/2fa/confirmar', { codigo: ahora(secreto) }, cookie);
            assert.strictEqual(new Set(codigos).size, 10);
            assert.ok(!JSON.stringify(cuenta).includes(codigos[0]) && !JSON.stringify(cuenta).includes(secreto), 'nada en claro en la cuenta');
            const login = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            assert.strictEqual(login.requiere2fa, true);
            assert.strictEqual(login.cookie, null);
        });
    });

    await t.test('TOTP 5: el token de reto no sirve como sesión, ni firmado con la clave de las sesiones', async () => {
        await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            assert.strictEqual((await pedir('GET', '/auth/me', null, `sesion_dasna=${reto}`)).estado, 401);
            const falso = jwt.sign({ email: EMAIL, proposito: '2fa' }, process.env.JWT_SECRET);
            assert.strictEqual((await pedir('GET', '/auth/me', null, `sesion_dasna=${falso}`)).estado, 401);
            // Y al revés: una sesión no vale como reto
            const sesion = jwt.sign({ email: EMAIL }, process.env.JWT_SECRET);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto: sesion, codigo: 'ABCDE-FGHIJ' })).estado, 401);
        });
    });

    await t.test('TOTP 6: un código válido abre la sesión una sola vez', async () => {
        const secreto = await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            const codigo = ahora(secreto);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: 'nada' })).estado, 401);
            const bien = await pedir('POST', '/login/2fa', { reto, codigo });
            assert.strictEqual(bien.estado, 200);
            assert.strictEqual((await pedir('GET', '/auth/me', null, bien.cookie)).email, EMAIL);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo })).estado, 401, 'el mismo código no vale otra vez');
        });
    });

    await t.test('TOTP 7: un código de recuperación vale una vez, escrito de cualquier forma', async () => {
        await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: ' abcdefghij ' })).estado, 200);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: 'ABCDE-FGHIJ' })).estado, 401);
        });
    });

    await t.test('TOTP 8: al sexto intento la cuenta espera, aunque el código sea bueno', async () => {
        const secreto = await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            for (let i = 0; i < 5; i++) assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: 'nada' })).estado, 401);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: ahora(secreto) })).estado, 429);
        });
    });

    await t.test('TOTP 9: si se cambia la contraseña, el reto anterior deja de valer', async () => {
        await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            cuenta.passwordCambiadaEn = new Date(Date.now() + 2000);
            assert.strictEqual((await pedir('POST', '/login/2fa', { reto, codigo: 'ABCDE-FGHIJ' })).estado, 401);
        });
    });

    await t.test('TOTP 10: desactivar pide la contraseña y un código', async () => {
        await cuentaCon2fa();
        await conServidor(async (pedir) => {
            const { reto } = await pedir('POST', '/login', { email: EMAIL, password: CLAVE });
            const secreto = totp.descifrar(cuenta.totpSecreto);
            const { cookie } = await pedir('POST', '/login/2fa', { reto, codigo: ahora(secreto) });
            assert.strictEqual((await pedir('POST', '/2fa/desactivar', { password: 'otra-clave', codigo: 'ABCDE-FGHIJ' }, cookie)).estado, 400);
            assert.strictEqual((await pedir('POST', '/2fa/desactivar', { password: CLAVE, codigo: 'nada' }, cookie)).estado, 400);
            assert.strictEqual(cuenta.totpActivo, true);
            assert.strictEqual((await pedir('POST', '/2fa/desactivar', { password: CLAVE, codigo: 'ABCDE-FGHIJ' }, cookie)).estado, 200);
            assert.ok((await pedir('POST', '/login', { email: EMAIL, password: CLAVE })).cookie, 'el login vuelve a ser de un paso');
        });
    });
});
