// ============================================================
// CAPA DE LÓGICA — reglas de los módulos (Sprint 2, PBI-27)
// Funciones puras: no tocan la base de datos ni HTTP. Reciben
// «hoy» (AAAA-MM-DD) del cliente para que el resultado no dependa
// de la zona horaria del servidor y se puedan probar con fechas fijas.
// logica.js las expone con aplicarRegla(); api.js con /api/reglas/:nombre.
// ============================================================

// --- Fechas como texto AAAA-MM-DD ---
function claveDia(fecha) {
    const f = new Date(fecha);
    if (Number.isNaN(f.getTime())) return '';
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

function desdeClave(k) {
    const [a, m, d] = String(k).slice(0, 10).split('-').map(Number);
    return new Date(a, m - 1, d);
}

function sumarDias(k, n) {
    const f = desdeClave(k);
    f.setDate(f.getDate() + n);
    return claveDia(f);
}

function esClave(k) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && claveDia(desdeClave(k)) === k;
}

function aMinutos(hhmm) {
    const [h, m] = String(hhmm || '0:0').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

function aHora(min) {
    const x = ((Math.round(min) % 1440) + 1440) % 1440;
    return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}

// --- Lenguaje natural: «comida familiar mañana», «26 octubre» ---
const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_TXT = {
    ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4,
    may: 5, mayo: 5, jun: 6, junio: 6, jul: 7, julio: 7, ago: 8, agosto: 8,
    sep: 9, sept: 9, septiembre: 9, setiembre: 9,
    oct: 10, octubre: 10, nov: 11, noviembre: 11, dic: 12, diciembre: 12
};
const NUMEROS_TXT = {
    uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
    veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, treintayuno: 31
};
const RE_MESES = Object.keys(MESES_TXT).sort((a, b) => b.length - a.length).join('|');
const RE_NUMS = Object.keys(NUMEROS_TXT).sort((a, b) => b.length - a.length).join('|');

function limpiarConectores(t) {
    return t.replace(/\s+/g, ' ')
        .replace(/^[\s,;:—-]+/, '')
        .replace(/[\s,;:—-]+$/, '')
        .replace(/^(?:de|del|el|la|los|en|para|a)\s+/i, '')
        .replace(/\s+(?:de|del|el|la|los|en|para|a)$/i, '')
        .trim();
}

// Devuelve { fecha: 'AAAA-MM-DD', resto }: la fecha y el texto sin ella
function interpretarFecha(texto, hoyK) {
    texto = String(texto || '');
    const hoy = desdeClave(hoyK);
    const sumar = (dias) => { const f = new Date(hoy); f.setDate(f.getDate() + dias); return f; };
    const validar = (anio, mes, dia) => {
        const f = new Date(anio, mes - 1, dia);
        return f.getMonth() === mes - 1 && f.getDate() === dia ? f : null;
    };
    // Un «1 enero» escrito en diciembre es del año que viene (si queda muy atrás)
    const subirAnioSiVieja = (f) => {
        if (!f) return null;
        const umbral = new Date(hoy);
        umbral.setDate(umbral.getDate() - 180);
        if (f < umbral) f.setFullYear(f.getFullYear() + 1);
        return f;
    };

    let fecha = null;
    let frag = '';
    const intentar = (re, calculo) => {
        if (fecha) return;
        const m = re.exec(texto);
        if (!m) return;
        const f = calculo(m);
        if (f) { fecha = f; frag = m[0]; }
    };

    intentar(/\bpasado\s+ma[ñn]ana\b/i, () => sumar(2));
    intentar(/\bma[ñn]ana\b/i, () => sumar(1));
    intentar(/\bayer\b/i, () => sumar(-1));
    intentar(/\bhoy\b/i, () => new Date(hoy));
    intentar(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, (m) => validar(Number(m[1]), Number(m[2]), Number(m[3])));
    intentar(/\b(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?\b/, (m) => {
        const anio = m[3] ? (Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3])) : hoy.getFullYear();
        const f = validar(anio, Number(m[2]), Number(m[1]));
        return m[3] ? f : subirAnioSiVieja(f);
    });
    intentar(new RegExp(`\\b(?:el\\s+)?(\\d{1,2})\\s+(?:de\\s+|del\\s+)?(${RE_MESES})\\b`, 'i'),
        (m) => subirAnioSiVieja(validar(hoy.getFullYear(), MESES_TXT[m[2].toLowerCase()], Number(m[1]))));
    intentar(new RegExp(`\\b(?:el\\s+)?(${RE_NUMS})\\s+(?:de\\s+|del\\s+)?(${RE_MESES})\\b`, 'i'),
        (m) => subirAnioSiVieja(validar(hoy.getFullYear(), MESES_TXT[m[2].toLowerCase()], NUMEROS_TXT[m[1].toLowerCase()])));
    intentar(/\b(?:el\s+)?(\d{1,2})\s+de\s+este\s+mes\b/i,
        (m) => validar(hoy.getFullYear(), hoy.getMonth() + 1, Number(m[1])));
    intentar(new RegExp(`\\b(?:el\\s+)?(${RE_NUMS})\\s+de\\s+este\\s+mes\\b`, 'i'),
        (m) => validar(hoy.getFullYear(), hoy.getMonth() + 1, NUMEROS_TXT[m[1].toLowerCase()]));
    intentar(/\bpr[oó]ximo\s+mes\b/i, () => {
        const mes = hoy.getMonth() + 1;
        const dia = Math.min(hoy.getDate(), new Date(hoy.getFullYear(), mes + 1, 0).getDate());
        return new Date(hoy.getFullYear(), mes, dia);
    });
    intentar(/\b(?:el\s+|este\s+|pr[oó]ximo\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i, (m) => {
        const mapa = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, domingo: 0 };
        const objetivo = mapa[m[1].toLowerCase().replace(/[éá]/g, (c) => (c === 'é' ? 'e' : 'a'))];
        return sumar((objetivo - hoy.getDay() + 7) % 7);
    });
    intentar(/\b(?:el\s+)?(?:este\s+)?(?:finde|fin\s+de\s+semana)\b/i, () => {
        const d = hoy.getDay();
        if (d === 0 || d === 6) return new Date(hoy);
        return sumar((6 - d + 7) % 7);
    });

    let resto = texto;
    if (frag) resto = texto.replace(new RegExp(frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
    resto = limpiarConectores(resto);
    return { fecha: claveDia(fecha || hoy), resto, conFecha: Boolean(fecha) };
}

// Lo que se apunta en Eventos/Estudio es de hoy en adelante: una fecha sin
// año que ya ha pasado («festival en julio», dicho en noviembre) es del año que viene
function alFuturo(fechaK, texto, hoyK) {
    if (fechaK >= hoyK || /ayer|\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/i.test(texto)) return fechaK;
    const f = desdeClave(fechaK);
    f.setFullYear(f.getFullYear() + 1);
    return claveDia(f);
}

function numeroDe(t) {
    const x = String(t).toLowerCase();
    return /^\d+$/.test(x) ? Number(x) : NUMEROS_TXT[x];
}

const TIPOS_EVENTO = [
    ['comida', /\b(comida|comer|almuerzo|brunch|desayuno)\b/i],
    ['cena', /\b(cena|ceno|cenar)\b/i],
    ['viaje', /\b(viaje|viajo|vuelo|escapada)\b/i],
    ['concierto', /\b(concierto)\b/i],
    ['festival', /\b(festival)\b/i],
    ['cumple', /\b(cumple|cumpleaños|cumpleanos)\b/i],
    ['quedada', /\b(quedada|quedo|quedar|fiesta|cafe|café)\b/i]
];

function tipoDeEvento(texto) {
    const t = TIPOS_EVENTO.find(([, re]) => re.test(texto));
    return t ? t[0] : 'otro';
}

// «los últimos tres días de febrero viaje a Roma», «del 3 al 5 de mayo», «a las 21:30»
function interpretarEvento(texto, hoyK) {
    texto = String(texto || '');
    const hoy = desdeClave(hoyK);
    const anioPara = (mes, dia) => (new Date(hoy.getFullYear(), mes - 1, dia) < hoy ? hoy.getFullYear() + 1 : hoy.getFullYear());
    const N = `(\\d{1,2}|${RE_NUMS})`;
    const M = `(${RE_MESES})`;
    let inicio = null;
    let fin = null;
    let frag = '';

    // últimos / primeros N días de <mes>
    let m = new RegExp(`\\b(?:los\\s+)?(?:(?:[uú]ltimos)|(primeros))\\s+${N}\\s+d[ií]as\\s+(?:de|del)\\s+${M}\\b`, 'i').exec(texto);
    if (m) {
        const n = numeroDe(m[2]);
        const mes = MESES_TXT[m[3].toLowerCase()];
        const diasMes = new Date(hoy.getFullYear(), mes, 0).getDate();
        if (n && n <= diasMes) {
            const a = anioPara(mes, m[1] ? 1 : diasMes);
            const ultimo = new Date(a, mes, 0).getDate();
            inicio = claveDia(new Date(a, mes - 1, m[1] ? 1 : ultimo - n + 1));
            fin = claveDia(new Date(a, mes - 1, m[1] ? n : ultimo));
            frag = m[0];
        }
    }
    // del X (de mes) al Y de mes
    if (!inicio) {
        m = new RegExp(`\\b(?:del|desde\\s+el)\\s+${N}(?:\\s+de\\s+${M})?\\s+(?:al|hasta\\s+el)\\s+${N}\\s+de\\s+${M}\\b`, 'i').exec(texto);
        if (m) {
            const d1 = numeroDe(m[1]);
            const d2 = numeroDe(m[3]);
            const mes2 = MESES_TXT[m[4].toLowerCase()];
            const mes1 = m[2] ? MESES_TXT[m[2].toLowerCase()] : mes2;
            const a1 = anioPara(mes1, d1);
            inicio = claveDia(new Date(a1, mes1 - 1, d1));
            fin = claveDia(new Date(mes2 < mes1 ? a1 + 1 : a1, mes2 - 1, d2));
            frag = m[0];
        }
    }

    let resto;
    if (inicio) {
        resto = texto.replace(frag, ' ');
    } else {
        const it = interpretarFecha(texto, hoyK);
        inicio = alFuturo(it.fecha, texto, hoyK);
        resto = it.resto;
    }
    // Hora: «a las 21:30», «a las 9», «a las nueve y media de la noche»
    let hora = '';
    const h = /\ba\s+las?\s+(\d{1,2})(?:[:.](\d{2}))?(\s+y\s+media)?(?:\s+de\s+la\s+(tarde|noche))?\b/i.exec(resto);
    if (h) {
        let hh = Number(h[1]);
        const mm = h[2] ? Number(h[2]) : (h[3] ? 30 : 0);
        if (h[4] && hh < 12) hh += 12;
        if (hh <= 23 && mm <= 59) {
            hora = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
            resto = resto.replace(h[0], ' ');
        }
    }
    resto = limpiarConectores(resto.replace(/^\s*(?:tengo|hay|voy\s+a|me\s+voy\s+de)\s+/i, '').replace(/^(?:que)\s+/i, ''));
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    return {
        inicio,
        fin: fin && fin !== inicio ? fin : '',
        hora,
        titulo: resto,
        tipo: tipoDeEvento(texto)
    };
}

// Estudio: «tengo examen de Procesos el 12 de diciembre»
function interpretarEstudio(texto, hoyK) {
    texto = String(texto || '');
    const it = interpretarFecha(texto, hoyK);
    const tipos = [['examen', /\b(examen|parcial|final|prueba)\b/i], ['practica', /\bpr[aá]ctica/i], ['deberes', /\bdeberes\b/i], ['tarea', /\b(tarea|entrega|trabajo)\b/i]];
    const tipo = (tipos.find(([, re]) => re.test(texto)) || ['tarea'])[0];
    let resto = it.resto.replace(/^\s*(?:tengo|hay)\s+(?:un|una|el|la)?\s*/i, '').trim();
    let asignatura = '';
    const a = /\b(?:de|del)\s+(.+)$/i.exec(resto);
    if (a && /^(examen|parcial|final|pr[aá]ctica|deberes|tarea|entrega|trabajo)\b/i.test(resto)) {
        asignatura = a[1].trim();
        resto = resto.slice(0, a.index).trim();
    }
    resto = resto.charAt(0).toUpperCase() + resto.slice(1);
    asignatura = asignatura.charAt(0).toUpperCase() + asignatura.slice(1);
    return { tipo, titulo: resto, asignatura, fecha: alFuturo(it.fecha, texto, hoyK) };
}

// --- Estudio: reparte las horas de cada tema en los días hasta el examen ---
const HORAS_DIA_POR_DEFECTO = 2;   // si no llegan horas válidas, se estudian 2 h al día

// Convierte lo que llega (texto, número o nada) en las horas de estudio de cada día
function horasDeEstudio(horasDia) {
    const horas = Number(horasDia);
    return Number.isFinite(horas) && horas > 0 ? horas : HORAS_DIA_POR_DEFECTO;
}

function planificarTemas(temas, fechaExamen, horasDia, hoyK) {
    const horasPorDia = horasDeEstudio(horasDia);
    const ultimo = sumarDias(fechaExamen, -1);
    const dias = [];
    for (let k = hoyK; k < ultimo; k = sumarDias(k, 1)) dias.push(k);
    const total = temas.reduce((s, t) => s + (Number(t.horas) || 0), 0);
    if (!dias.length) return { plan: [{ dia: hoyK, texto: 'Repaso general' }], falta: total };
    const plan = [];
    let iDia = 0;
    let libre = horasPorDia;
    for (const t of temas) {
        let resto = Number(t.horas) || 0;
        while (resto > 0.01 && iDia < dias.length) {
            const toca = Math.min(resto, libre);
            plan.push({ dia: dias[iDia], texto: `${t.nombre} (${String(Math.round(toca * 10) / 10).replace('.', ',')} h)` });
            resto -= toca;
            libre -= toca;
            if (libre <= 0.01) { iDia++; libre = horasPorDia; }
        }
    }
    plan.push({ dia: ultimo, texto: 'Repaso general' });
    const porDia = new Map();
    for (const p of plan) porDia.set(p.dia, [...(porDia.get(p.dia) || []), p.texto]);
    return {
        plan: [...porDia].map(([dia, textos]) => ({ dia, texto: textos.join(' · ') })),
        falta: Math.max(0, total - dias.length * horasPorDia)
    };
}

// --- Beber agua: un vaso cada X, adelantado a media hora antes de cada comida ---
function horarioAgua(aj) {
    const ini = aMinutos(aj.levantar);
    let fin = aMinutos(aj.acostar);
    if (fin <= ini) fin += 1440;
    const cada = Math.max(30, Number(aj.cada) || 120);
    const comidas = (aj.comidas || []).filter(Boolean).map((h) => {
        let x = aMinutos(h);
        if (x < ini) x += 1440;
        return x;
    });
    const tomas = [];
    for (let t = ini + 15; t <= fin - 30; t += cada) {
        const cerca = comidas.find((cm) => Math.abs(cm - t) < cada / 2);
        tomas.push({ min: cerca !== undefined ? Math.max(ini, cerca - 30) : t, comida: cerca !== undefined });
    }
    const vistos = new Set();
    return tomas.filter((t) => (vistos.has(t.min) ? false : vistos.add(t.min)))
        .sort((a, b) => a.min - b.min)
        .map((t) => ({ hora: aHora(t.min), comida: t.comida, min: t.min }));
}

// --- Sueño: horas de acostarse para despertar al final de un ciclo de 90 min ---
function horasSueno({ cena, levantar, tardo }) {
    const c = aMinutos(cena);
    const l = aMinutos(levantar);
    const t = Math.max(0, Math.min(180, Number(tardo) || 0));
    const desdeCena = (acostar) => ((acostar - c) % 1440 + 1440) % 1440;
    const opciones = [6, 5, 4].map((ciclos) => {
        const acostar = l - ciclos * 90 - t;
        return { ciclos, horas: ciclos * 1.5, hora: aHora(acostar), recomendada: ciclos === 5, pronto: desdeCena(acostar) < 120 };
    });
    return { cena: aHora(c), levantar: aHora(l), tardo: t, opciones };
}

// --- Outfits: puntúa cada conjunto según el tiempo, la comodidad y lo arreglado ---
function puntuarOutfit(d, pide) {
    let p = 0;
    if (pide.tiempo) p += (d.tiempos || []).includes(pide.tiempo) ? 4 : -3;
    if (pide.comodidad) p -= Math.abs((Number(d.comodidad) || 3) - pide.comodidad) * 1.5;
    if (pide.arreglo) p -= Math.abs((Number(d.arreglo) || 3) - pide.arreglo) * 1.5;
    return p;
}

// Devuelve los 4 mejores [{ id, puntos }] (vacío si no se pide nada)
function sugerirOutfits(outfits, pide) {
    if (!pide || !(pide.tiempo || pide.comodidad || pide.arreglo)) return [];
    return outfits.map((o) => ({ id: o.id, puntos: puntuarOutfit(o.datos || {}, pide) }))
        .sort((a, b) => b.puntos - a.puntos)
        .slice(0, 4);
}

// --- Visionboard: reparte los pasos en los meses que quedan hasta la meta ---
function planPorMeses(pasos, fechaMeta, hoyK) {
    if (!pasos.length) return [];
    const ini = desdeClave(hoyK);
    const fin = desdeClave(fechaMeta || `${ini.getFullYear()}-12-31`);
    const meses = [];
    const f = new Date(ini.getFullYear(), ini.getMonth(), 1);
    while (f <= fin && meses.length < 36) { meses.push(new Date(f)); f.setMonth(f.getMonth() + 1); }
    if (!meses.length) meses.push(new Date(ini.getFullYear(), ini.getMonth(), 1));
    return pasos.map((p, i) => {
        const mes = meses[Math.min(meses.length - 1, Math.floor(i * meses.length / pasos.length))];
        return { ...p, mes: `${MESES_LARGOS[mes.getMonth()]} ${mes.getFullYear()}` };
    });
}

// --- Panel: resumen de la semana (Sprint 2, ideas) ---
const AGUA_POR_DEFECTO = { levantar: '08:00', acostar: '23:30', cada: 120, comidas: ['08:30', '14:00', '21:00'] };

// registros: { modulo: [{ fecha: 'AAAA-MM-DD', datos }] } (solo los módulos activos)
function resumenSemana(registros, hoyK) {
    const desde = sumarDias(hoyK, -6);
    const enSemana = (r) => r.fecha >= desde && r.fecha <= hoyK;
    const de = (m) => registros[m] || null;
    const resumen = { desde, hasta: hoyK, hoy: {} };

    if (de('agua')) {
        const ajustes = de('agua').find((r) => r.datos && r.datos.tipo === 'ajustes');
        const meta = horarioAgua({ ...AGUA_POR_DEFECTO, ...((ajustes && ajustes.datos) || {}) }).length || 8;
        const dias = de('agua').filter((r) => r.datos && r.datos.tipo === 'dia');
        const semana = dias.filter(enSemana);
        const vasos = semana.reduce((t, r) => t + (Number(r.datos.vasos) || 0), 0);
        resumen.agua = {
            meta,
            mediaVasos: Math.round((vasos / 7) * 10) / 10,
            diasMeta: semana.filter((r) => Number(r.datos.vasos) >= meta).length
        };
        const deHoy = dias.find((r) => r.fecha === hoyK);
        resumen.hoy.agua = { vasos: (deHoy && Number(deHoy.datos.vasos)) || 0, meta };
    }
    if (de('diario')) {
        const semana = de('diario').filter(enSemana);
        const humores = semana.map((r) => Number(r.datos && r.datos.humor)).filter((h) => h > 0);
        resumen.hoy.diario = semana.some((r) => r.fecha === hoyK);
        resumen.diario = {
            dias: new Set(semana.map((r) => r.fecha)).size,
            humorMedio: humores.length ? Math.round((humores.reduce((a, b) => a + b, 0) / humores.length) * 10) / 10 : null
        };
    }
    if (de('gimnasio')) {
        const sesiones = de('gimnasio').filter((r) => r.datos && r.datos.tipo === 'sesion');
        resumen.gimnasio = { entrenos: sesiones.filter(enSemana).length };
        resumen.hoy.gimnasio = sesiones.some((r) => r.fecha === hoyK);
    }
    return resumen;
}

// ============================================================
// MI CICLO: predicción a partir de los días apuntados.
// Cada día: { fecha, sangrado 0-4, relaciones, sintomas[] }.
//  sangrado: 0 nada, 1 manchado, 2 ligero, 3 medio, 4 abundante.
// Una regla empieza el primer día con sangrado >= 2 tras al menos
// 3 días sin sangrar. La duración del ciclo es la media de los
// últimos 6 ciclos (o 28 si aún no hay ninguno completo). La
// ovulación se estima 14 días antes de la próxima regla y la
// ventana fértil va de 5 días antes a 1 después.
// Los síntomas se miden en «días antes de la regla»: si en la
// mitad o más de los ciclos completos aparece un síntoma, se
// avisa en esos días del ciclo actual.
// ============================================================
const SINTOMAS_CICLO = {
    triste: 'más triste',
    antojos: 'con antojos',
    pecho: 'con dolor de pecho',
    granos: 'con granos',
    dolor: 'con dolor de regla',
    hinchazon: 'con hinchazón'
};
const CICLO_POR_DEFECTO = 28;
const REGLA_POR_DEFECTO = 5;
const DIAS_SEMANA_TXT = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const diasEntre = (a, b) => Math.round((desdeClave(b) - desdeClave(a)) / 86400000);
const media = (l) => l.reduce((x, y) => x + y, 0) / l.length;

function cuandoTxt(n, k) {
    if (n === 0) return 'hoy';
    if (n === 1) return 'mañana';
    return `el ${DIAS_SEMANA_TXT[desdeClave(k).getUTCDay()]} (en ${n} días)`;
}

function analizarCiclo(dias, hoyK) {
    const lista = (dias || []).filter((d) => d && esClave(d.fecha) && d.fecha <= hoyK)
        .sort((a, b) => a.fecha.localeCompare(b.fecha));

    // 1. Reglas: bloques de días con sangrado (huecos de hasta 2 días)
    const sangra = lista.filter((d) => Number(d.sangrado) >= 1);
    const reglas = [];
    for (const d of sangra) {
        const ult = reglas[reglas.length - 1];
        if (ult && diasEntre(ult.fin, d.fecha) <= 3) { ult.fin = d.fecha; ult.dias.push(d); continue; }
        if (Number(d.sangrado) >= 2) reglas.push({ inicio: d.fecha, fin: d.fecha, dias: [d] });
    }

    // 2. Duraciones (se descartan ciclos raros: < 15 o > 60 días, p. ej. un mes sin apuntar)
    const ciclos = [];
    for (let i = 1; i < reglas.length; i++) {
        const n = diasEntre(reglas[i - 1].inicio, reglas[i].inicio);
        if (n >= 15 && n <= 60) ciclos.push({ inicio: reglas[i - 1].inicio, siguiente: reglas[i].inicio, dias: n });
    }
    const ultimos = ciclos.slice(-6).map((c) => c.dias);
    const duracionCiclo = ultimos.length ? Math.round(media(ultimos)) : CICLO_POR_DEFECTO;
    const duracionRegla = reglas.length ? Math.round(media(reglas.slice(-6).map((r) => diasEntre(r.inicio, r.fin) + 1))) : REGLA_POR_DEFECTO;
    const variacion = ultimos.length >= 2 ? Math.round(Math.sqrt(media(ultimos.map((x) => (x - duracionCiclo) ** 2)))) : null;
    const confianza = ultimos.length >= 4 && variacion <= 3 ? 'alta' : ultimos.length >= 2 ? 'media' : 'baja';

    const base = { duracionCiclo, duracionRegla, ciclosCompletos: ciclos.length, variacion, confianza, patrones: [], avisos: [] };
    if (!reglas.length) return { ...base, hayDatos: lista.length > 0 };

    // 3. Dónde estás hoy y qué viene
    const ultima = reglas[reglas.length - 1];
    const diaCiclo = diasEntre(ultima.inicio, hoyK) + 1;
    const proximaRegla = sumarDias(ultima.inicio, duracionCiclo);
    const retraso = Math.max(0, diasEntre(proximaRegla, hoyK));
    const ovulacion = sumarDias(proximaRegla, -14);
    const fertil = { desde: sumarDias(ovulacion, -5), hasta: sumarDias(ovulacion, 1) };
    let fase = 'lutea';
    if (diaCiclo <= Math.max(duracionRegla, diasEntre(ultima.inicio, ultima.fin) + 1)) fase = 'regla';
    else if (hoyK >= fertil.desde && hoyK <= fertil.hasta) fase = 'fertil';
    else if (hoyK < fertil.desde) fase = 'folicular';

    // 4. Patrones de síntomas en los ciclos completos
    const patrones = [];
    if (ciclos.length) {
        for (const [clave, texto] of Object.entries(SINTOMAS_CICLO)) {
            const antes = [];   // días que faltaban para la siguiente regla
            const delCiclo = []; // día del ciclo (1 = primer día de regla)
            let conSintoma = 0;
            for (const c of ciclos) {
                const enCiclo = lista.filter((d) => d.fecha >= c.inicio && d.fecha < c.siguiente && (d.sintomas || []).includes(clave));
                if (!enCiclo.length) continue;
                conSintoma++;
                enCiclo.forEach((d) => { antes.push(diasEntre(d.fecha, c.siguiente)); delCiclo.push(diasEntre(c.inicio, d.fecha) + 1); });
            }
            if (conSintoma < 2 || conSintoma / ciclos.length < 0.5) continue;
            const q = (l, f) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(f * l.length))];
            // Si suele pasar en la primera mitad del ciclo se cuenta desde el inicio
            // de la regla («días 1–2»); si no, hacia atrás desde la siguiente («3–2 días antes»)
            const alPrincipio = q(delCiclo, 0.5) <= duracionCiclo / 2;
            patrones.push(alPrincipio
                ? { sintoma: clave, texto, referencia: 'inicio', desde: q(delCiclo, 0.25), hasta: q(delCiclo, 0.75), ciclos: conSintoma, de: ciclos.length }
                : { sintoma: clave, texto, referencia: 'antes', desde: q(antes, 0.75), hasta: q(antes, 0.25), ciclos: conSintoma, de: ciclos.length });
        }
    }

    // 5. Avisos de los próximos 3 días (hoy incluido)
    const avisos = [];
    const faltan = diasEntre(hoyK, proximaRegla);
    if (retraso > 0 && hoyK > ultima.fin) avisos.push({ tipo: 'retraso', texto: `Tu regla lleva ${retraso} ${retraso === 1 ? 'día' : 'días'} de retraso según tu ciclo medio.` });
    else if (faltan >= 0 && faltan <= 3) avisos.push({ tipo: 'regla', texto: `Seguramente te baje ${cuandoTxt(faltan, proximaRegla)}.` });
    const aFertil = diasEntre(hoyK, fertil.desde);
    if (aFertil >= 0 && aFertil <= 2) avisos.push({ tipo: 'fertil', texto: `Tu ventana fértil empieza ${cuandoTxt(aFertil, fertil.desde)}.` });
    else if (fase === 'fertil') avisos.push({ tipo: 'fertil', texto: `Estás en tu ventana fértil (hasta el ${Number(fertil.hasta.slice(8))}).` });
    if (retraso === 0) {
        for (const p of patrones) {
            // Ventana prevista: en este ciclo o, si ya pasó, en el siguiente
            const ventanas = p.referencia === 'inicio'
                ? [ultima.inicio, proximaRegla].map((ini) => [sumarDias(ini, p.desde - 1), sumarDias(ini, p.hasta - 1)])
                : [[sumarDias(proximaRegla, -p.desde), sumarDias(proximaRegla, -p.hasta)]];
            const [desde, hasta] = ventanas.find(([, h]) => h >= hoyK) || ventanas[ventanas.length - 1];
            const empieza = diasEntre(hoyK, desde);
            if (hoyK >= desde && hoyK <= hasta) avisos.push({ tipo: 'sintoma', sintoma: p.sintoma, texto: `Estos días sueles estar ${p.texto}.` });
            else if (empieza > 0 && empieza <= 3) avisos.push({ tipo: 'sintoma', sintoma: p.sintoma, texto: `En ${empieza} ${empieza === 1 ? 'día' : 'días'} sueles empezar a estar ${p.texto}.` });
        }
    }

    return {
        ...base, hayDatos: true, ultimaRegla: { inicio: ultima.inicio, fin: ultima.fin },
        diaCiclo, fase, proximaRegla, retraso, ovulacion, fertil, patrones, avisos
    };
}

// ============================================================
// Issue #24 - Campos obligatorios de los registros de cada módulo
// El cliente ya los pide, pero el servidor no se fía: una petición
// hecha a mano no puede guardar registros que la interfaz no dejaría.
// Devuelve el mensaje de error, o null si los datos son válidos.
// ============================================================
const textoLleno = (v) => typeof v === 'string' && v.trim() !== '';
const sinPoner = (v) => v === undefined || v === null || v === '';
// Listas que la app recorre: si vienen, son listas de objetos
const listasMal = (d, campos) => campos.some((c) => !sinPoner(d[c])
    && !(Array.isArray(d[c]) && d[c].every((x) => x && typeof x === 'object')));

const VALIDAR_MODULO = {
    ahorros(d) {
        if (d.tipo !== undefined && d.tipo !== 'gasto' && d.tipo !== 'ingreso') return 'El tipo debe ser «gasto» o «ingreso».';
        if (!textoLleno(d.concepto)) return 'Escribe un concepto.';
        if (typeof d.cantidad !== 'number' || !Number.isFinite(d.cantidad) || d.cantidad <= 0) return 'La cantidad debe ser un número mayor que 0.';
        return null;
    },
    gimnasio(d) {
        if (d.tipo !== 'rutina' && d.tipo !== 'sesion') return 'El tipo debe ser «rutina» o «sesion».';
        if (d.tipo === 'rutina' && !textoLleno(d.nombre)) return 'Ponle nombre a la rutina.';
        if (!Array.isArray(d.ejercicios) || d.ejercicios.length === 0) return 'Añade al menos un ejercicio.';
        if (!d.ejercicios.every((e) => e && textoLleno(e.maquina))) return 'Cada ejercicio necesita su máquina.';
        return null;
    },
    comidas(d) {
        if (!['comida', 'alimento', 'preparado', 'compra'].includes(d.tipo)) return 'El tipo debe ser comida, alimento, preparado o compra.';
        if (!textoLleno(d.nombre)) return 'Escribe el nombre.';
        return null;
    },
    estudio(d) {
        if (!sinPoner(d.tipo) && !['examen', 'deberes', 'practica', 'tarea'].includes(d.tipo)) return 'El tipo debe ser examen, deberes, practica o tarea.';
        if (!textoLleno(d.titulo)) return 'Ponle un título.';
        if (listasMal(d, ['recordatorios', 'temas', 'plan'])) return 'Los recordatorios, los temas y el plan deben ser listas.';
        return null;
    },
    eventos(d) {
        if (!textoLleno(d.titulo)) return 'Escribe qué es.';
        if (!sinPoner(d.fin) && !esClave(d.fin)) return 'La fecha final no es válida.';
        return null;
    },
    viajes(d) {
        if (!textoLleno(d.destino)) return 'Escribe el destino.';
        if (!sinPoner(d.fin) && !esClave(d.fin)) return 'La fecha de vuelta no es válida.';
        if (listasMal(d, ['transportes', 'planes'])) return 'Los billetes y los planes deben ser listas.';
        return null;
    },
    visionboard(d) {
        if (!textoLleno(d.titulo)) return 'Escribe tu sueño u objetivo.';
        if (listasMal(d, ['pasos'])) return 'Los pasos deben ser una lista.';
        return null;
    },
    pelislibros(d) {
        return textoLleno(d.titulo) ? null : 'Ponle un título.';
    },
    diario(d) {
        const escrito = ['resumen', 'mejor', 'gratitud', 'aprender', 'mejorar', 'tiempo', 'foto', 'texto'].some((c) => textoLleno(d[c]));
        return escrito || Number(d.humor) > 0 ? null : 'Escribe algo antes de guardar.';
    },
    sueno(d) {
        return textoLleno(d.levantar) ? null : 'Pon a qué hora te levantas.';
    },
    agua(d) {
        if (d.tipo === 'dia') return Number.isInteger(d.vasos) && d.vasos >= 0 ? null : 'Los vasos deben ser un número entero, 0 o más.';
        if (d.tipo === 'ajustes') return textoLleno(d.levantar) && textoLleno(d.acostar) ? null : 'Pon a qué hora te levantas y te acuestas.';
        return 'El tipo debe ser «dia» o «ajustes».';
    },
    outfits(d) {
        const algo = ['foto', 'arriba', 'abajo', 'vestido', 'abrigo', 'calzado', 'complementos'].some((c) => textoLleno(d[c]));
        return algo ? null : 'Pon una foto o alguna prenda.';
    },
    ciclo(d) {
        if (!Number.isInteger(d.sangrado) || d.sangrado < 0 || d.sangrado > 4) return 'El sangrado debe ser un número del 0 al 4.';
        if (!sinPoner(d.sintomas) && !Array.isArray(d.sintomas)) return 'Los síntomas deben ser una lista.';
        return null;
    }
};

function validarDatosModulo(clave, datos) {
    const validar = Object.hasOwn(VALIDAR_MODULO, clave) ? VALIDAR_MODULO[clave] : null;
    return validar ? validar(datos) : null;
}

// El correo se guarda y se busca siempre en minúsculas y sin espacios: para MongoDB
// «Ana@x.com» y «ana@x.com» son textos distintos y abrían dos cuentas (issue #31).
function normalizarEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : email;
}

// ¿La sesión se abrió antes del último cambio de contraseña? (issue #36)
// `iat` del JWT va en segundos enteros: la fecha del cambio se redondea igual, para no
// rechazar un login hecho en el mismo segundo. Sin fecha, nunca se ha cambiado.
function sesionAnteriorAlCambio(iat, cambiadaEn) {
    if (!cambiadaEn) return false;
    return !(iat >= Math.floor(new Date(cambiadaEn).getTime() / 1000));
}

module.exports = {
    sesionAnteriorAlCambio,
    normalizarEmail,
    validarDatosModulo,
    analizarCiclo,
    SINTOMAS_CICLO,
    esClave,
    interpretarFecha,
    interpretarEvento,
    interpretarEstudio,
    planificarTemas,
    horarioAgua,
    horasSueno,
    sugerirOutfits,
    planPorMeses,
    sumarDias,
    resumenSemana
};
