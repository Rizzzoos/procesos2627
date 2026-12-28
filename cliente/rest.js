// ============================================================
// Capa de comunicación del cliente con la API (servidor/rest.js)
// Solo se encarga de cambiar de pestaña y de enviar peticiones.
// ============================================================

// --- Cambiar entre pestañas de Iniciar sesión / Crear cuenta ---
// Formularios de la portada: solo uno visible a la vez
function soloFormulario(id) {
    ['formLogin', 'formRegistro', 'formRecuperar', 'formRestablecer', 'formCodigo'].forEach((f) => {
        const el = document.getElementById(f);
        if (el) el.classList.toggle('oculto', f !== id);
    });
    ['mensaje', 'mensajeRegistro', 'mensajeRecuperar', 'mensajeRestablecer', 'mensajeCodigo'].forEach((m) => {
        const el = document.getElementById(m);
        if (el) el.textContent = '';
    });
    const conPestanas = id === 'formLogin' || id === 'formRegistro';
    document.querySelector('.tabs').classList.toggle('oculto', !conPestanas);
    document.querySelector('.oauth-box').classList.toggle('oculto', !conPestanas);
}

function mostrarLogin() {
    soloFormulario('formLogin');
    document.getElementById('formLogin').classList.remove('oculto');
    document.getElementById('formRegistro').classList.add('oculto');
    document.getElementById('tab-login').classList.add('activo');
    document.getElementById('tab-registro').classList.remove('activo');
    document.getElementById('mensaje').textContent = '';
    document.getElementById('mensajeRegistro').textContent = '';
}

function mostrarRegistro() {
    soloFormulario('formRegistro');
    document.getElementById('formLogin').classList.add('oculto');
    document.getElementById('formRegistro').classList.remove('oculto');
    document.getElementById('tab-login').classList.remove('activo');
    document.getElementById('tab-registro').classList.add('activo');
    document.getElementById('mensaje').textContent = '';
    document.getElementById('mensajeRegistro').textContent = '';
}

// --- Iniciar sesión ---
async function enviarDatos(ruta) {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const mensajeDiv = document.getElementById('mensaje');

    // Vaciamos el mensaje antes de hacer la petición
    mensajeDiv.textContent = '';
    mensajeDiv.style.color = '';

    try {
        const res = await fetch(ruta, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const resultado = await res.json();

        if (res.ok && resultado.requiere2fa) {
            mostrarCodigo(resultado.reto);
        } else if (res.ok) {
            // Si el login es correcto, vamos al panel de la app
            window.location.href = '/app.html';
        } else {
            // Si hay error, lo mostramos
            mensajeDiv.textContent = resultado.error;
            mensajeDiv.style.color = '#fb7185';
        }
    } catch (error) {
        mensajeDiv.textContent = 'Error de conexión con el servidor.';
        mensajeDiv.style.color = '#fb7185';
    }
}

// --- Segundo paso: el código de la verificación en dos pasos ---
let retoLogin = ''; // token de 5 min que demuestra que la contraseña era correcta

function mostrarCodigo(reto) {
    retoLogin = reto;
    soloFormulario('formCodigo');
    const campo = document.getElementById('cod-codigo');
    campo.value = '';
    campo.focus();
}

async function enviarCodigo() {
    const codigo = document.getElementById('cod-codigo').value;
    const boton = document.getElementById('cod-enviar');
    boton.disabled = true;
    const r = await peticionJson('/api/login/2fa', { method: 'POST', body: JSON.stringify({ reto: retoLogin, codigo }) });
    boton.disabled = false;
    if (r.error) return pintarMensaje('mensajeCodigo', r.error, false);
    window.location.href = '/app.html';
}

// --- Crear cuenta ---
async function crearCuenta() {
    const email = document.getElementById('reg-email').value;
    const nombre = document.getElementById('reg-nombre').value;
    const password = document.getElementById('reg-password').value;
    const password2 = document.getElementById('reg-password2').value;
    const mensajeDiv = document.getElementById('mensajeRegistro');

    mensajeDiv.textContent = '';
    mensajeDiv.style.color = '';

    // Validaciones en el cliente (el servidor también valida)
    if (password.length < 8) {
        mensajeDiv.textContent = 'La contraseña debe tener mínimo 8 caracteres.';
        mensajeDiv.style.color = '#fb7185';
        return;
    }
    if (password !== password2) {
        mensajeDiv.textContent = 'Las contraseñas no coinciden.';
        mensajeDiv.style.color = '#fb7185';
        return;
    }

    try {
        const res = await fetch('/api/registro', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, nombre })
        });

        const resultado = await res.json();

        if (res.ok) {
            // HITO 4: la cuenta queda PENDIENTE hasta abrir el correo.
            // No redirigimos: mostramos el aviso para que sepa qué hacer.
            mostrarLogin();
            const mensajeDiv = document.getElementById('mensaje');
            mensajeDiv.textContent = resultado.mensaje;
            mensajeDiv.style.color = '#4ade80'; // verde para éxito
        } else {
            mensajeDiv.textContent = resultado.error;
            mensajeDiv.style.color = '#fb7185';
        }
    } catch (error) {
        mensajeDiv.textContent = 'Error de conexión con el servidor.';
        mensajeDiv.style.color = '#fb7185';
    }
}

// --- Recuperar contraseña ---
function mostrarRecuperar() {
    const email = document.getElementById('email').value;
    soloFormulario('formRecuperar');
    const campo = document.getElementById('rec-email');
    if (email && !campo.value) campo.value = email;
    campo.focus();
}

function pintarMensaje(id, texto, ok) {
    const div = document.getElementById(id);
    div.textContent = texto;
    div.style.color = ok ? '#4ade80' : '#fb7185';
}

async function pedirRecuperacion() {
    const email = document.getElementById('rec-email').value.trim();
    const boton = document.getElementById('rec-enviar');
    if (!email) return pintarMensaje('mensajeRecuperar', 'Escribe tu correo.', false);
    boton.disabled = true;
    const r = await peticionJson('/api/recuperar', { method: 'POST', body: JSON.stringify({ email }) });
    boton.disabled = false;
    pintarMensaje('mensajeRecuperar', r.mensaje || r.error, !!r.mensaje);
}

// El enlace del correo abre /?recuperar=TOKEN
function mostrarRestablecer(token) {
    soloFormulario('formRestablecer');
    document.getElementById('formRestablecer').dataset.token = token;
    window.history.replaceState({}, '', '/');
}

async function guardarNuevaContrasena() {
    const form = document.getElementById('formRestablecer');
    const password = document.getElementById('res-password').value;
    const password2 = document.getElementById('res-password2').value;
    if (password.length < 8) return pintarMensaje('mensajeRestablecer', 'La contraseña debe tener mínimo 8 caracteres.', false);
    if (password !== password2) return pintarMensaje('mensajeRestablecer', 'Las contraseñas no coinciden.', false);
    const boton = document.getElementById('res-guardar');
    boton.disabled = true;
    const r = await peticionJson('/api/restablecer', { method: 'POST', body: JSON.stringify({ token: form.dataset.token, password }) });
    boton.disabled = false;
    if (r.error) return pintarMensaje('mensajeRestablecer', r.error, false);
    mostrarLogin();
    pintarMensaje('mensaje', r.mensaje, true);
}

// --- HITO 4: acceso con Google (solo redirige; el servidor hace el resto) ---
function entrarConGoogle() {
    window.location.href = '/api/oauth/google';
}

// --- HITO 4: mensajes que llegan por la URL (confirmación / OAuth) ---
// /?resultado=confirmada -> cuenta activa
// /?resultado=error|google_denegado|... -> algo ha fallado, se explica igual
function mostrarResultadoUrl() {
    const params = new URLSearchParams(window.location.search);
    const recuperar = params.get('recuperar');
    if (recuperar) return mostrarRestablecer(recuperar);
    const resultado = params.get('resultado');
    if (!resultado) return;

    const mensajes = {
        'confirmada': ['Cuenta confirmada. Ya puedes iniciar sesión.', '#4ade80'],
        'error': ['El enlace de confirmación no es válido o ha caducado. Regístrate de nuevo.', '#fbbf24'],
        'google_denegado': ['Has cancelado el inicio de sesión con Google.', '#fbbf24'],
        'oauth_no_configurado': ['El inicio de sesión con Google no está configurado en el servidor.', '#fbbf24'],
        'oauth_fallo': ['No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo.', '#fbbf24'],
        'codigo_ausente': ['Google no devolvió el código de autorización. Inténtalo de nuevo.', '#fbbf24']
    };
    const [texto, color] = mensajes[resultado] || ['Se ha producido un error. Inténtalo de nuevo.', '#fb7185'];

    mostrarLogin();
    const div = document.getElementById('mensaje');
    div.textContent = texto;
    div.style.color = color;

    // Limpiamos la URL para que no se repita el mensaje al recargar
    window.history.replaceState({}, '', '/');
}
window.addEventListener('DOMContentLoaded', mostrarResultadoUrl);

// ============================================================
// FASE 1: API del motor de módulos y de la sesión
// Solo comunicación con el servidor: la presentación vive en
// app.js y las vistas (frontera ARQ-03).
// ============================================================

async function peticionJson(ruta, opciones = {}) {
    try {
        const res = await fetch(ruta, {
            headers: { 'Content-Type': 'application/json' },
            ...opciones
        });
        return await res.json();
    } catch (error) {
        return { error: 'Error de conexión con el servidor.' };
    }
}

// Sesión actual ({ email, rol }) o null si no hay cookie válida
async function obtenerSesion() {
    const r = await peticionJson('/api/auth/me');
    return r && r.email ? r : null;
}

// Verificación en dos pasos (issue #30)
const estado2fa = () => peticionJson('/api/2fa');
const iniciar2fa = () => peticionJson('/api/2fa/iniciar', { method: 'POST' });
const confirmar2fa = (codigo) => peticionJson('/api/2fa/confirmar', { method: 'POST', body: JSON.stringify({ codigo }) });
const desactivar2fa = (password, codigo) => peticionJson('/api/2fa/desactivar', { method: 'POST', body: JSON.stringify({ password, codigo }) });

async function cerrarSesionApp() {
    await peticionJson('/api/logout', { method: 'POST' });
    window.location.href = '/index.html';
}

async function obtenerModulos() {
    return peticionJson('/api/modulos');
}

async function listarRegistros(clave, filtros = {}) {
    const q = new URLSearchParams();
    if (filtros.limite) q.set('limite', filtros.limite);
    if (filtros.desde) q.set('desde', filtros.desde);
    if (filtros.hasta) q.set('hasta', filtros.hasta);
    const sufijo = q.toString() ? `?${q.toString()}` : '';
    return peticionJson(`/api/modulos/${encodeURIComponent(clave)}/registros${sufijo}`);
}

async function crearRegistro(clave, datos, fecha) {
    return peticionJson(`/api/modulos/${encodeURIComponent(clave)}/registros`, {
        method: 'POST',
        body: JSON.stringify({ datos, fecha })
    });
}

async function borrarRegistro(clave, id) {
    return peticionJson(`/api/modulos/${encodeURIComponent(clave)}/registros/${encodeURIComponent(id)}`, {
        method: 'DELETE'
    });
}

async function actualizarRegistro(clave, id, datos) {
    return peticionJson(`/api/modulos/${encodeURIComponent(clave)}/registros/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ datos })
    });
}

async function listarUsuarios() {
    return peticionJson('/api/admin/usuarios');
}

async function estadoUsuario(email) {
    return peticionJson(`/api/admin/usuarios/${encodeURIComponent(email)}/estado`);
}

async function eliminarUsuario(email) {
    return peticionJson(`/api/usuarios/${encodeURIComponent(email)}`, { method: 'DELETE' });
}

// Foto al ticket: el servidor la lee con IA y devuelve { productos } o { error }
async function leerTicket(imagen, mime) {
    return peticionJson('/api/ticket', {
        method: 'POST',
        body: JSON.stringify({ imagen, mime })
    });
}

// Reglas de los módulos (las calcula el servidor). Añade «hoy» del
// navegador y devuelve los datos, o { error } si algo falla.
async function regla(nombre, params = {}) {
    const hoy = hoyNavegador();
    const r = await peticionJson(`/api/reglas/${encodeURIComponent(nombre)}`, {
        method: 'POST',
        body: JSON.stringify({ hoy, ...params })
    });
    return r && r.exito ? r.datos : { error: (r && r.error) || 'No se pudo calcular.' };
}

function hoyNavegador() {
    const f = new Date();
    return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

// Guardar qué módulos ve (primer uso y «Elegir módulos»)
async function guardarModulos(claves) {
    return peticionJson('/api/modulos', { method: 'PUT', body: JSON.stringify({ claves }) });
}

// Mi ciclo: predicción (la calcula el servidor)
async function ciclo() {
    const r = await peticionJson(`/api/ciclo?hoy=${hoyNavegador()}`);
    return r && r.exito ? r.datos : { error: (r && r.error) || 'No se pudo leer tu ciclo.' };
}

// Resumen de la semana (lo calcula el servidor)
async function resumen() {
    const r = await peticionJson(`/api/resumen?hoy=${hoyNavegador()}`);
    return r && r.exito ? r.datos : { error: (r && r.error) || 'No se pudo leer el resumen.' };
}

// Exportar mis datos (todo, o un módulo): devuelve { blob, nombre } o { error }
async function descargarDatos(formato, modulo = '') {
    try {
        const extra = modulo ? `&modulo=${encodeURIComponent(modulo)}` : '';
        const res = await fetch(`/api/exportar?formato=${encodeURIComponent(formato)}${extra}`);
        if (!res.ok) {
            const r = await res.json().catch(() => ({}));
            return { error: r.error || 'No se pudieron exportar tus datos.' };
        }
        const nombre = (/filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '') || [])[1] || `dasna.${formato}`;
        return { blob: await res.blob(), nombre };
    } catch (error) {
        return { error: 'Error de conexión con el servidor.' };
    }
}

// Web Push (PBI-24): avisos con la app cerrada
async function pushClave() {
    const r = await peticionJson('/api/push/clave');
    return (r && r.clave) || null;
}
async function pushSuscribir(suscripcion) {
    return peticionJson('/api/push/suscribir', { method: 'POST', body: JSON.stringify(suscripcion) });
}
async function pushBaja(endpoint) {
    return peticionJson('/api/push/baja', { method: 'POST', body: JSON.stringify({ endpoint }) });
}
// Todos los avisos de un módulo (sustituyen a los que hubiera en el servidor)
async function guardarAvisos(nombre, avisos) {
    return peticionJson(`/api/avisos/${encodeURIComponent(nombre)}`, { method: 'PUT', body: JSON.stringify({ avisos }) });
}

// Espacio de nombres para las vistas (app.js usa rest.funcion(...))
const rest = {
    obtenerSesion,
    cerrarSesionApp,
    obtenerModulos,
    listarRegistros,
    crearRegistro,
    actualizarRegistro,
    borrarRegistro,
    listarUsuarios,
    estadoUsuario,
    estado2fa,
    iniciar2fa,
    confirmar2fa,
    desactivar2fa,
    eliminarUsuario,
    leerTicket,
    regla,
    guardarModulos,
    resumen,
    ciclo,
    descargarDatos,
    pushClave,
    pushSuscribir,
    pushBaja,
    guardarAvisos
};
