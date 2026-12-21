const test = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const express = require('express');
const { crearLimitador, PROXIES_DE_CONFIANZA } = require('./limite.js');

test('Límite de intentos de login por IP', async (t) => {
    await t.test('L1: deja pasar hasta el máximo de fallos y luego bloquea', () => {
        const l = crearLimitador({ max: 3, ventanaMs: 60000 });
        for (let i = 0; i < 3; i++) { assert.ok(l.comprobar('ip', 1000).permitido); l.fallo('ip', 1000); }
        const r = l.comprobar('ip', 1000);
        assert.strictEqual(r.permitido, false);
        assert.strictEqual(r.minutos, 1);
    });
    await t.test('L2: el bloqueo caduca con la ventana', () => {
        const l = crearLimitador({ max: 1, ventanaMs: 60000 });
        l.fallo('ip', 0);
        assert.strictEqual(l.comprobar('ip', 30000).permitido, false);
        assert.ok(l.comprobar('ip', 60000).permitido);
    });
    await t.test('L3: un login correcto borra los fallos y cada IP va aparte', () => {
        const l = crearLimitador({ max: 1, ventanaMs: 60000 });
        l.fallo('a', 0);
        assert.strictEqual(l.comprobar('a', 1).permitido, false);
        assert.ok(l.comprobar('b', 1).permitido);
        l.exito('a');
        assert.ok(l.comprobar('a', 2).permitido);
    });
    await t.test('L4: una X-Forwarded-For inventada no salta el límite (issue #27)', async () => {
        // Mismo montaje que index.js y el login de api.js: el proxy añade la IP real al final
        const l = crearLimitador({ max: 10, ventanaMs: 15 * 60 * 1000 });
        const app = express();
        app.set('trust proxy', PROXIES_DE_CONFIANZA);
        app.post('/login', (req, res) => {
            if (!l.comprobar(req.ip).permitido) return res.status(429).end();
            l.fallo(req.ip);
            res.status(400).end();
        });
        const servidor = app.listen(0, '127.0.0.1');
        await once(servidor, 'listening');
        try {
            const estados = [];
            for (let i = 1; i <= 12; i++) {
                const res = await fetch(`http://127.0.0.1:${servidor.address().port}/login`, {
                    method: 'POST',
                    headers: { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.7` },
                });
                estados.push(res.status);
            }
            assert.deepStrictEqual(estados, [...Array(10).fill(400), 429, 429]);
        } finally {
            servidor.close();
        }
    });
});
