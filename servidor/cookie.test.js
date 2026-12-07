const test = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const express = require('express');
const logica = require('./logica.js');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-solo-para-pruebas';

// El login correcto se simula: estas pruebas solo miran la cookie que pone la capa API.
logica.loginUsuario = async () => ({ exito: true, rol: 'usuario', mensaje: 'Bienvenido' });

// api.js lee NODE_ENV al cargarse, así que se vuelve a cargar para cada entorno.
function cargarApi(entorno) {
    const anterior = process.env.NODE_ENV;
    process.env.NODE_ENV = entorno;
    delete require.cache[require.resolve('./api.js')];
    const { crearRouter } = require('./api.js');
    if (anterior === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = anterior;

    const app = express();
    app.use(express.json());
    app.use('/api', crearRouter());
    return app;
}

async function cookieDelLogin(app) {
    const servidor = app.listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    try {
        const res = await fetch(`http://127.0.0.1:${servidor.address().port}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'ana@ejemplo.com', password: 'una-clave-larga' }),
        });
        assert.strictEqual(res.status, 200);
        return res.headers.get('set-cookie');
    } finally {
        servidor.close();
    }
}

test('Cookie de sesión del login', async (t) => {
    await t.test('C1: en producción lleva HttpOnly, Secure, SameSite=Lax y caduca a las 2 h', async () => {
        const cookie = await cookieDelLogin(cargarApi('production'));
        assert.match(cookie, /^sesion_dasna=/);
        assert.match(cookie, /HttpOnly/);
        assert.match(cookie, /Secure/);
        assert.match(cookie, /SameSite=Lax/);
        assert.match(cookie, /Max-Age=7200/);
    });
    await t.test('C2: en local no lleva Secure, para poder probar con http', async () => {
        const cookie = await cookieDelLogin(cargarApi('development'));
        assert.match(cookie, /HttpOnly/);
        assert.doesNotMatch(cookie, /Secure/);
        assert.match(cookie, /SameSite=Lax/);
        assert.match(cookie, /Max-Age=7200/);
    });
});
