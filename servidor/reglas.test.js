// Pruebas de las reglas de los módulos (Sprint 2, PBI-27).
// No necesitan base de datos: se prueba logica.aplicarRegla con un «hoy» fijo.
const test = require('node:test');
const assert = require('node:assert');
const logica = require('./logica.js');
const reglas = require('./reglas.js');

const HOY = '2026-11-10'; // martes
const regla = (nombre, params) => logica.aplicarRegla(nombre, { hoy: HOY, ...params });

test('Reglas de los módulos (PBI-27)', async (t) => {
    await t.test('R1: una regla que no existe o sin «hoy» se rechaza', () => {
        assert.strictEqual(regla('inventada', {}).exito, false);
        assert.strictEqual(logica.aplicarRegla('fecha', { texto: 'mañana' }).exito, false);
        assert.strictEqual(regla('fecha', { texto: '' }).exito, false);
        assert.strictEqual(regla('fecha', { texto: 'x'.repeat(301) }).exito, false);
        assert.strictEqual(regla('__proto__', {}).exito, false);
    });

    await t.test('R2: fecha en lenguaje natural', () => {
        assert.deepStrictEqual(regla('fecha', { texto: 'comida familiar mañana' }).datos,
            { fecha: '2026-11-11', resto: 'comida familiar', conFecha: true });
        assert.strictEqual(regla('fecha', { texto: 'quedada el viernes' }).datos.fecha, '2026-11-13');
        assert.strictEqual(regla('fecha', { texto: '2 de enero comida' }).datos.fecha, '2027-01-02', 'enero dicho en noviembre es del año que viene');
        assert.strictEqual(regla('fecha', { texto: 'sin fecha' }).datos.fecha, HOY);
    });

    await t.test('R3: eventos con rangos, hora y tipo', () => {
        const roma = regla('evento', { texto: 'los últimos tres días de febrero viaje a Roma' }).datos;
        assert.deepStrictEqual(roma, { inicio: '2027-02-26', fin: '2027-02-28', hora: '', titulo: 'Viaje a Roma', tipo: 'viaje' });
        const cena = regla('evento', { texto: '24 diciembre ceno en casa de la abuela a las 21:30' }).datos;
        assert.strictEqual(cena.inicio, '2026-12-24');
        assert.strictEqual(cena.hora, '21:30');
        assert.strictEqual(cena.tipo, 'cena');
        const rango = regla('evento', { texto: 'festival del 3 al 5 de julio' }).datos;
        assert.deepStrictEqual([rango.inicio, rango.fin, rango.tipo], ['2027-07-03', '2027-07-05', 'festival']);
        assert.strictEqual(regla('evento', { texto: 'concierto el 1 de marzo' }).datos.inicio, '2027-03-01', 'fecha pasada sin año va al año que viene');
    });

    await t.test('R4: estudio lee tipo, asignatura y fecha', () => {
        assert.deepStrictEqual(regla('estudio', { texto: 'tengo examen de Procesos el 12 de diciembre' }).datos,
            { tipo: 'examen', titulo: 'Examen', asignatura: 'Procesos', fecha: '2026-12-12' });
        assert.strictEqual(regla('estudio', { texto: 'entrega de la práctica mañana' }).datos.tipo, 'practica');
    });

    await t.test('R5: plan de estudio reparte horas y avisa si no da tiempo', () => {
        const ok = regla('plan-estudio', { temas: [{ nombre: 'Tema 1', horas: 2 }, { nombre: 'Tema 2', horas: 3 }], examen: '2026-11-15', horasDia: 2 }).datos;
        assert.strictEqual(ok.falta, 0);
        assert.strictEqual(ok.plan[0].dia, HOY);
        assert.strictEqual(ok.plan.at(-1).texto, 'Repaso general');
        assert.strictEqual(ok.plan.at(-1).dia, '2026-11-14');
        const corto = regla('plan-estudio', { temas: [{ nombre: 'Todo', horas: 20 }], examen: '2026-11-12', horasDia: 2 }).datos;
        assert.strictEqual(corto.falta, 18, 'solo hay un día de estudio antes del día de repaso');
        assert.strictEqual(regla('plan-estudio', { temas: [{ horas: 1 }], examen: '2026-11-01', horasDia: 2 }).exito, false, 'examen pasado');
        assert.strictEqual(regla('plan-estudio', { temas: [{ horas: 1 }], examen: '2026-12-01', horasDia: 30 }).exito, false, 'más de 16 h al día');
        // Llamando a la regla pura sin pasar por logica.js: negativos e Infinity usan las 2 h por defecto
        const temas = [{ nombre: 'Tema 1', horas: 5 }];
        const base = reglas.planificarTemas(temas, '2026-11-15', undefined, HOY);
        for (const malo of [-2, Infinity, 'abc']) {
            assert.deepStrictEqual(reglas.planificarTemas(temas, '2026-11-15', malo, HOY), base, `horasDia = ${malo}`);
        }
    });

    await t.test('R6: agua, un vaso cada 2 h adelantado antes de comer', () => {
        const h = regla('agua', { levantar: '08:00', acostar: '23:30', cada: 120, comidas: ['14:00'] }).datos;
        assert.strictEqual(h[0].hora, '08:15');
        assert.ok(h.some((t) => t.hora === '13:30' && t.comida), 'media hora antes de comer');
        assert.ok(h.every((t, i) => i === 0 || t.min > h[i - 1].min), 'ordenado y sin repetidos');
        assert.strictEqual(regla('agua', { levantar: 'pronto', acostar: '23:00' }).exito, false);
    });

    await t.test('R7: sueño en ciclos de 90 minutos', () => {
        const s = regla('sueno', { cena: '21:30', levantar: '09:00', tardo: 20 }).datos;
        assert.deepStrictEqual(s.opciones.map((o) => o.hora), ['23:40', '01:10', '02:40']);
        assert.strictEqual(s.opciones.find((o) => o.recomendada).ciclos, 5);
        const temprano = regla('sueno', { cena: '21:00', levantar: '07:00', tardo: 0 }).datos;
        assert.strictEqual(temprano.opciones[0].pronto, true, 'acostarse a las 22:00 es solo 1 h después de cenar');
    });

    await t.test('R8: outfits ordenados por parecido a lo que se pide', () => {
        const outfits = [
            { id: 'a', datos: { tiempos: ['❄️'], comodidad: 5, arreglo: 1 } },
            { id: 'b', datos: { tiempos: ['☀️'], comodidad: 3, arreglo: 4 } },
            { id: 'c', datos: { tiempos: ['☀️'], comodidad: 5, arreglo: 1 } }
        ];
        const r = regla('outfits', { outfits, pide: { tiempo: '☀️', comodidad: 5, arreglo: 1 } }).datos;
        assert.deepStrictEqual(r.map((x) => x.id), ['c', 'a', 'b'], 'b acierta el tiempo pero falla mucho en lo arreglado');
        assert.deepStrictEqual(regla('outfits', { outfits, pide: {} }).datos, [], 'sin preguntas no hay sugerencias');
    });

    await t.test('R9: visionboard reparte los pasos por meses', () => {
        const [plan] = regla('visionboard', { metas: [{ pasos: [{ texto: 'a' }, { texto: 'b' }], fecha: '2026-12-31' }] }).datos;
        assert.deepStrictEqual(plan.map((p) => p.mes), ['Noviembre 2026', 'Diciembre 2026']);
    });
});

// Issue #24: el servidor exige los mismos campos que pide la interfaz
test('Campos obligatorios de los registros de módulo (issue #24)', () => {
    const reglas = require('./reglas.js');
    const v = reglas.validarDatosModulo;

    // Lo que manda la app de verdad se acepta
    assert.strictEqual(v('ahorros', { tipo: 'gasto', concepto: 'Cine', cantidad: 8 }), null);
    assert.strictEqual(v('ahorros', { concepto: 'Chucherías', cantidad: 4.5 }), null, 'registros antiguos sin tipo');
    assert.strictEqual(v('gimnasio', { tipo: 'rutina', nombre: 'Pierna', ejercicios: [{ maquina: 'Prensa', series: 3 }] }), null);
    assert.strictEqual(v('gimnasio', { tipo: 'sesion', rutina: 'Pierna', ejercicios: [{ maquina: 'Prensa' }], nota: '' }), null);
    for (const tipo of ['comida', 'alimento', 'preparado', 'compra']) {
        assert.strictEqual(v('comidas', { tipo, nombre: 'Tomate' }), null, tipo);
    }

    // Lo que la interfaz no dejaría crear se rechaza (el ejemplo de la issue y otros)
    assert.ok(v('gimnasio', { basura: true }));
    assert.ok(v('gimnasio', { tipo: 'rutina', nombre: '', ejercicios: [{ maquina: 'Prensa' }] }));
    assert.ok(v('gimnasio', { tipo: 'rutina', nombre: 'Pierna', ejercicios: [] }));
    assert.ok(v('gimnasio', { tipo: 'sesion', ejercicios: [{ series: 3 }] }));
    for (const maquina of [123, false, {}, ['Prensa']]) {
        assert.ok(v('gimnasio', { tipo: 'rutina', nombre: 'Pierna', ejercicios: [{ maquina }] }), `maquina = ${JSON.stringify(maquina)}`);
    }
    assert.ok(v('ahorros', { tipo: 'gasto', concepto: 'Cine', cantidad: -8 }));
    assert.ok(v('ahorros', { tipo: 'gasto', concepto: 'Cine', cantidad: '8' }));
    assert.ok(v('ahorros', { tipo: 'regalo', concepto: 'Cine', cantidad: 8 }));
    assert.ok(v('ahorros', { tipo: 'gasto', concepto: '   ', cantidad: 8 }));
    assert.ok(v('comidas', { tipo: 'compra' }));
    assert.ok(v('comidas', { nombre: 'Tomate' }));
    assert.ok(v('__proto__', {}) === null, 'una clave rara no rompe nada');
});

test('Campos obligatorios en el resto de módulos', () => {
    const v = reglas.validarDatosModulo;
    // Lo que manda la app, incluidos los campos vacíos que deja sin rellenar
    const bien = [
        ['estudio', { tipo: 'examen', titulo: 'Parcial', asignatura: '', recordatorios: [{ dia: '2026-12-20', texto: 'Repasar' }], temas: [], plan: [], notas: '' }],
        ['estudio', { titulo: 'Parcial' }],
        ['eventos', { titulo: 'Cena', tipo: 'cena', fin: '', hora: '' }],
        ['eventos', { titulo: 'Festival', tipo: 'festival', fin: '2026-12-20', hora: null }],
        ['viajes', { destino: 'Lisboa', estado: 'quiero', fin: '', transportes: [], planes: [], notas: '' }],
        ['visionboard', { titulo: 'Correr 10 km', pasos: [{ texto: 'Empezar', hecho: false }], foto: '' }],
        ['pelislibros', { tipo: 'libro', titulo: 'Nada', autor: '' }],
        ['diario', { resumen: '', humor: 4, tiempo: null, foto: '' }],
        ['diario', { resumen: 'Buen día', humor: null }],
        ['sueno', { tipo: 'ajustes', cena: '21:00', levantar: '07:00', tardo: 15 }],
        ['agua', { tipo: 'dia', vasos: 0 }],
        ['agua', { tipo: 'ajustes', levantar: '08:00', acostar: '23:30', cada: 120, comidas: ['', '14:00', ''] }],
        ['outfits', { tipo: 'outfit', foto: '', arriba: 'Jersey', abajo: '' }],
        ['ciclo', { tipo: 'dia', sangrado: 0, relaciones: false, sintomas: [] }]
    ];
    for (const [modulo, d] of bien) assert.strictEqual(v(modulo, d), null, `${modulo} ${JSON.stringify(d)}`);

    const mal = [
        ['estudio', { tipo: 'examen', titulo: '  ' }], ['estudio', { tipo: 'fiesta', titulo: 'Parcial' }], ['estudio', { titulo: 'Parcial', plan: 'mañana' }],
        ['estudio', { titulo: 'Parcial', recordatorios: [null] }], ['eventos', { tipo: 'cena' }], ['eventos', { titulo: 'Cena', fin: 'luego' }],
        ['viajes', { estado: 'quiero' }], ['viajes', { destino: 'Lisboa', planes: {} }], ['visionboard', { pasos: [] }], ['pelislibros', { tipo: 'libro' }],
        ['diario', { basura: true }], ['diario', { resumen: '', humor: null }], ['sueno', { tipo: 'ajustes' }], ['agua', { tipo: 'dia', vasos: -1 }],
        ['agua', { tipo: 'dia', vasos: '3' }], ['agua', { vasos: 3 }], ['outfits', { tipo: 'outfit', foto: '', arriba: '' }], ['ciclo', { sangrado: 9 }]
    ];
    for (const [modulo, d] of mal) assert.ok(v(modulo, d), `${modulo} ${JSON.stringify(d)}`);
});

test('El correo se guarda en minúsculas y sin espacios (issue #31)', () => {
    assert.strictEqual(reglas.normalizarEmail('Ana@Ejemplo.COM'), 'ana@ejemplo.com');
    assert.strictEqual(reglas.normalizarEmail('  ana@ejemplo.com '), 'ana@ejemplo.com');
    assert.strictEqual(reglas.normalizarEmail('ana@ejemplo.com'), 'ana@ejemplo.com');
    assert.strictEqual(reglas.normalizarEmail(undefined), undefined, 'si falta, lo rechaza la validación de siempre');
});

test('Una sesión anterior al cambio de contraseña no vale (issue #36)', () => {
    const cambio = new Date('2026-12-28T10:00:00.900Z');
    const seg = Math.floor(cambio.getTime() / 1000);
    assert.strictEqual(reglas.sesionAnteriorAlCambio(seg - 1, cambio), true);
    assert.strictEqual(reglas.sesionAnteriorAlCambio(seg, cambio), false, 'login en el mismo segundo del cambio');
    assert.strictEqual(reglas.sesionAnteriorAlCambio(seg + 1, cambio), false);
    assert.strictEqual(reglas.sesionAnteriorAlCambio(undefined, cambio), true, 'sin fecha de creación no se acepta');
    assert.strictEqual(reglas.sesionAnteriorAlCambio(seg, undefined), false, 'nunca ha cambiado la contraseña');
});
