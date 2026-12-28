const test = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const logica = require('./logica.js');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-solo-para-pruebas';
const { crearRouter } = require('./api.js');

// Estas pruebas miran protegerRuta (capa API): la respuesta de la lógica se simula.
async function pedirSesion(respuesta) {
    logica.comprobarSesion = respuesta;
    const app = express();
    app.use(cookieParser());
    app.use('/api', crearRouter());
    const servidor = app.listen(0, '127.0.0.1');
    await once(servidor, 'listening');
    try {
        const token = jwt.sign({ email: 'ana@ejemplo.com', rol: 'admin' }, process.env.JWT_SECRET, { expiresIn: '2h' });
        const res = await fetch(`http://127.0.0.1:${servidor.address().port}/api/auth/me`, {
            headers: { Cookie: `sesion_dasna=${token}` },
        });
        return { estado: res.status, cuerpo: await res.json() };
    } finally {
        servidor.close();
    }
}

test('Comprobación de la sesión en las rutas protegidas (issue #36)', async (t) => {
    await t.test('Sesión 1: un token bien firmado pero anterior al cambio de contraseña da 401', async () => {
        assert.strictEqual((await pedirSesion(async () => ({ exito: false }))).estado, 401);
    });
    await t.test('Sesión 2: el rol es el de la base de datos, no el del token', async () => {
        const { estado, cuerpo } = await pedirSesion(async () => ({ exito: true, rol: 'usuario' }));
        assert.strictEqual(estado, 200);
        assert.deepStrictEqual(cuerpo, { email: 'ana@ejemplo.com', rol: 'usuario' });
    });
    await t.test('Sesión 3: si falla la base de datos da 503 y no deja pasar', async () => {
        assert.strictEqual((await pedirSesion(async () => { throw new Error('sin conexión'); })).estado, 503);
    });
});
