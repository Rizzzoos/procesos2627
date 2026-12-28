// ============================================================
// CAPA API (endpoints REST)
// Único módulo que conoce HTTP: Express, cookies y JWT.
// No contiene reglas de negocio: solo traduce peticiones/respuestas
// y delega en la capa de lógica (logica.js).
// ============================================================
const express = require('express');
const jwt = require('jsonwebtoken');
const logica = require('./logica.js');
const oauth = require('./oauth.js'); // Hito 4: inicio de sesión con Google
const ticket = require('./ticket.js'); // Foto al ticket: lectura con IA (Gemini)
const totp = require('./totp.js'); // Clave propia para el token de reto (issue #30)
const { crearLimitador } = require('./limite.js');
const push = require('./push.js'); // Web Push (PBI-24)
const crypto = require('crypto');

// Límite de intentos por IP: 10 fallos de login en 15 min bloquean esa IP 15 min.
// Frena a quien prueba contraseñas o correos a lo bruto (riesgo aceptado en D-15).
const limiteLogin = crearLimitador({ max: 10, ventanaMs: 15 * 60 * 1000 });
// Recuperar contraseña manda correos: como mucho 5 peticiones cada 15 min por IP
const limiteRecuperar = crearLimitador({ max: 5, ventanaMs: 15 * 60 * 1000 });

// Códigos de verificación en dos pasos: 5 intentos por cuenta cada 15 min
const limite2fa = crearLimitador({ max: 5, ventanaMs: 15 * 60 * 1000 });

// Lo que dura una sesión: lo mismo para la cookie que para el JWT
const SESION_SEGUNDOS = 2 * 60 * 60;

// Opciones de la cookie de sesión, las mismas en el login con contraseña y en el de Google.
// secure solo en producción (Cloud Run va por https; en local se prueba con http).
const OPCIONES_COOKIE = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESION_SEGUNDOS * 1000,
};

// Crear la sesión: JWT firmado dentro de la cookie
function abrirSesion(res, { email, rol }) {
    const token = jwt.sign({ email, rol }, process.env.JWT_SECRET, { expiresIn: SESION_SEGUNDOS });
    res.cookie('sesion_dasna', token, OPCIONES_COOKIE);
}

function demasiados(res, minutos) {
    res.status(429).json({ error: `Demasiados intentos. Vuelve a probar en ${minutos} min.` });
}

// Middleware "Guardaespaldas". Comprueba la cookie antes de dejar pasar.
async function protegerRuta(req, res, next) {
    const token = req.cookies.sesion_dasna;
    if (!token) return res.status(401).json({ error: 'No autorizado. Inicia sesión.' });

    let decodificado;
    try {
        decodificado = jwt.verify(token, process.env.JWT_SECRET);
        // Un token hecho para otra cosa (el reto de los dos pasos) no es una sesión
        if (decodificado.proposito) throw new Error('No es un token de sesión');
    } catch (error) {
        return res.status(401).json({ error: 'Sesión inválida o caducada.' });
    }

    let sesion;
    try {
        sesion = await logica.comprobarSesion(decodificado.email, decodificado.iat);
    } catch (error) {
        // Fallo de la base de datos: no se deja pasar, pero la sesión no tiene la culpa
        return res.status(503).json({ error: 'No se pudo comprobar la sesión. Inténtalo de nuevo.' });
    }
    if (!sesion.exito) return res.status(401).json({ error: 'Sesión inválida o caducada.' });

    req.usuario = { ...decodificado, rol: sesion.rol }; // email del token, rol de la base de datos
    next();
}

function crearRouter() {
    const router = express.Router();

    // Ruta para registrarse
    router.post('/registro', async (req, res) => {
        const { email, password, nombre } = req.body;
        const resultado = await logica.registrarUsuario(email, password, nombre);

        if (resultado.exito) res.status(200).json({ mensaje: resultado.mensaje });
        else res.status(400).json({ error: resultado.error });
    });

    // Ruta para iniciar sesión
    router.post('/login', async (req, res) => {
        const { email, password } = req.body;
        const permiso = limiteLogin.comprobar(req.ip);
        if (!permiso.permitido) return demasiados(res, permiso.minutos);
        const resultado = await logica.loginUsuario(email, password);
        if (!resultado.exito) {
            limiteLogin.fallo(req.ip);
            return res.status(400).json({ error: resultado.error });
        }
        if (resultado.requiere2fa) {
            // Todavía no hay sesión: solo un token de 5 min que sirve para mandar el código
            const reto = jwt.sign({ email: resultado.email, proposito: '2fa' }, totp.claveDerivada('reto-2fa'), { expiresIn: '5m' });
            return res.status(200).json({ requiere2fa: true, reto });
        }
        limiteLogin.exito(req.ip);
        abrirSesion(res, resultado); // el correo ya en minúsculas
        res.status(200).json({ mensaje: resultado.mensaje });
    });

    // Segundo paso del login: el código de la app o uno de recuperación
    router.post('/login/2fa', async (req, res) => {
        const { reto, codigo } = req.body || {};
        let datosReto;
        try {
            datosReto = jwt.verify(reto, totp.claveDerivada('reto-2fa'));
        } catch (error) {
            return res.status(401).json({ error: 'Ha pasado demasiado tiempo. Vuelve a iniciar sesión.' });
        }
        const permiso = limite2fa.comprobar(datosReto.email);
        if (!permiso.permitido) return demasiados(res, permiso.minutos);
        limite2fa.fallo(datosReto.email); // se cuenta antes de mirar, para que no se cuelen varios a la vez
        const resultado = await logica.segundoPaso(datosReto.email, codigo, datosReto.iat);
        if (!resultado.exito) return res.status(401).json({ error: resultado.error });
        limite2fa.exito(datosReto.email);
        limiteLogin.exito(req.ip);
        abrirSesion(res, resultado);
        res.status(200).json({ mensaje: resultado.mensaje });
    });

    // Activar, consultar y quitar la verificación en dos pasos (issue #30)
    router.get('/2fa', protegerRuta, async (req, res) => {
        const r = await logica.estadoTotp(req.usuario.email);
        if (r.exito) res.status(200).json({ activo: r.activo, codigosRestantes: r.codigosRestantes });
        else res.status(400).json({ error: r.error });
    });

    router.post('/2fa/iniciar', protegerRuta, async (req, res) => {
        const r = await logica.iniciarTotp(req.usuario.email);
        if (r.exito) res.status(200).json({ secreto: r.secreto, url: r.url });
        else res.status(400).json({ error: r.error });
    });

    router.post('/2fa/confirmar', protegerRuta, async (req, res) => {
        const r = await logica.confirmarTotp(req.usuario.email, (req.body || {}).codigo);
        if (r.exito) res.status(200).json({ codigos: r.codigos });
        else res.status(400).json({ error: r.error });
    });

    router.post('/2fa/desactivar', protegerRuta, async (req, res) => {
        const { password, codigo } = req.body || {};
        const permiso = limite2fa.comprobar(req.usuario.email);
        if (!permiso.permitido) return demasiados(res, permiso.minutos);
        limite2fa.fallo(req.usuario.email);
        const r = await logica.desactivarTotp(req.usuario.email, password, codigo);
        if (!r.exito) return res.status(400).json({ error: r.error });
        limite2fa.exito(req.usuario.email);
        res.status(200).json({ mensaje: 'Verificación en dos pasos desactivada.' });
    });

    // ========================================================
    // WEB PUSH (PBI-24): avisos con la app cerrada
    // ========================================================
    // Clave pública VAPID para que el navegador se suscriba (null si no está configurado)
    router.get('/push/clave', (req, res) => {
        res.status(200).json({ clave: push.clavePublica() });
    });

    router.post('/push/suscribir', protegerRuta, async (req, res) => {
        const resultado = await logica.guardarSuscripcion(req.usuario.email, req.body);
        if (resultado.exito) res.status(200).json({ mensaje: resultado.mensaje });
        else res.status(400).json({ error: resultado.error });
    });

    router.post('/push/baja', protegerRuta, async (req, res) => {
        const resultado = await logica.borrarSuscripcion(req.usuario.email, (req.body || {}).endpoint);
        if (resultado.exito) res.status(200).json({ mensaje: resultado.mensaje });
        else res.status(400).json({ error: resultado.error });
    });

    // El cliente manda TODOS los avisos de un módulo (sustituyen a los anteriores)
    router.put('/avisos/:nombre', protegerRuta, async (req, res) => {
        const resultado = await logica.guardarAvisos(req.usuario.email, req.params.nombre, (req.body || {}).avisos);
        if (resultado.exito) res.status(200).json({ guardados: resultado.guardados });
        else res.status(400).json({ error: resultado.error });
    });

    // Lo llama Cloud Scheduler cada 5 min con la cabecera X-Clave-Cron.
    // Sin la clave correcta no hace nada (comparación en tiempo constante).
    router.post('/push/enviar', async (req, res) => {
        const esperada = process.env.CRON_CLAVE || '';
        const recibida = String(req.get('X-Clave-Cron') || '');
        const a = Buffer.from(esperada), b = Buffer.from(recibida);
        if (!esperada || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return res.status(403).json({ error: 'No autorizado.' });
        }
        const resultado = await logica.enviarAvisosPendientes(push.enviar);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(500).json({ error: resultado.error });
    });

    // Recuperar contraseña: 1) pedir el enlace por correo, 2) elegir la nueva
    router.post('/recuperar', async (req, res) => {
        const permiso = limiteRecuperar.comprobar(req.ip);
        if (!permiso.permitido) return demasiados(res, permiso.minutos);
        limiteRecuperar.fallo(req.ip); // cuenta cada petición, salga bien o no
        const resultado = await logica.solicitarRecuperacion((req.body || {}).email);
        if (resultado.exito) res.status(200).json({ mensaje: resultado.mensaje });
        else res.status(400).json({ error: resultado.error });
    });

    router.post('/restablecer', async (req, res) => {
        const { token, password } = req.body || {};
        const resultado = await logica.restablecerPassword(token, password);
        if (resultado.exito) res.status(200).json({ mensaje: resultado.mensaje });
        else res.status(400).json({ error: resultado.error });
    });

    // ========================================================
    // HITO 4 - Confirmación de cuenta por correo
    // ========================================================

    // GET (el usuario pulsa el enlace del correo) -> confirma y redirige al login
    // con un motivo en la URL para que la interfaz muestre el mensaje.
    router.get('/confirmar', async (req, res) => {
        const resultado = await logica.confirmarCuenta(req.query.token);
        const motivo = resultado.exito ? 'confirmada' : 'error';
        res.redirect(`/?resultado=${motivo}`);
        // El detalle del error lo pierde la redirección, así que lo dejamos en el log
        if (!resultado.exito) console.log(`[LOG - ALERTA] Confirmación rechazada: ${resultado.error}`);
    });

    // ========================================================
    // HITO 4 - Inicio de sesión con Google (OAuth)
    // ========================================================

    // 1. Redirección a la pantalla de consentimiento de Google
    router.get('/oauth/google', (req, res) => {
        if (!oauth.configurado()) {
            // No devolvemos JSON: el botón navega con location.href, así que
            // volvemos a la portada con un motivo que la interfaz traduce.
            return res.redirect('/?resultado=oauth_no_configurado');
        }
        res.redirect(oauth.crearUrlAutorizacion());
    });

    // 2. Google vuelve aquí con el código; lo canjeamos y creamos sesión
    router.get('/oauth/google/callback', async (req, res) => {
        // Errores claros para el usuario: siempre acabamos en el login con un motivo
        const fallo = (motivo) => {
            console.log(`[LOG - ALERTA] OAuth con Google fallido: ${motivo}`);
            res.redirect(`/?resultado=${motivo}`);
        };

        if (!oauth.configurado()) return fallo('oauth_no_configurado');
        if (req.query.error) return fallo('google_denegado'); // el usuario canceló
        if (!req.query.code) return fallo('codigo_ausente');

        try {
            const perfil = await oauth.intercambiarCodigo(req.query.code);
            const resultado = await logica.entrarConGoogle(perfil.email, perfil.nombre);

            if (!resultado.exito) return fallo('oauth_fallo');

            // Misma sesión que el login con contraseña
            abrirSesion(res, resultado);
            res.redirect('/app.html');
        } catch (error) {
            return fallo('oauth_fallo');
        }
    });

    // Ruta para que el frontend compruebe si hay sesión activa
    router.get('/auth/me', protegerRuta, (req, res) => {
        res.status(200).json({ email: req.usuario.email, rol: req.usuario.rol });
    });

    // Ruta para cerrar sesión
    router.post('/logout', (req, res) => {
        res.clearCookie('sesion_dasna');
        res.status(200).json({ mensaje: 'Sesión cerrada' });
    });

    // 1. Listar todos los usuarios (solo administrador)
    router.get('/admin/usuarios', protegerRuta, async (req, res) => {
        const resultado = await logica.listarUsuarios(req.usuario.rol);

        if (resultado.exito) res.status(200).json(resultado.datos);
        else res.status(403).json({ error: resultado.error });
    });

    // 2. Comprobar si un usuario está activo (solo administrador)
    router.get('/admin/usuarios/:email/estado', protegerRuta, async (req, res) => {
        const emailAComprobar = req.params.email;
        const resultado = await logica.comprobarEstado(emailAComprobar, req.usuario.rol);

        if (resultado.exito) res.status(200).json({ activo: resultado.activo, estado: resultado.estado });
        else res.status(403).json({ error: resultado.error });
    });

    // 3. Eliminar usuario (Propio o cualquiera si eres admin)
    router.delete('/usuarios/:email', protegerRuta, async (req, res) => {
        const resultado = await logica.eliminarUsuario(
            req.params.email,
            req.usuario.email,
            req.usuario.rol
        );

        if (!resultado.exito) return res.status(403).json({ error: resultado.error });
        // Si se ha borrado a sí misma, se cierra también su sesión
        if (resultado.propia) res.clearCookie('sesion_dasna');
        res.status(200).json({ exito: true, mensaje: resultado.mensaje });
    });

    // [VARIANTE 5] Decidir si un actor puede eliminar a un objetivo (ruta pública, no requiere sesión)
    router.post('/prueba/eliminar', (req, res) => {
        const { actor, objetivo, administradores } = req.body || {};
        const resultado = logica.puedeEliminar(actor, objetivo, administradores);

        if (resultado.error) {
            res.status(400).json({ error: resultado.error });
        } else {
            res.status(200).json({ permitido: resultado.permitido, motivo: resultado.motivo });
        }
    });

    // ========================================================
    // HITO 5 - MOTOR DE MÓDULOS (genérico para todos)
    // Rutas protegidas: siempre trabajan sobre el usuario
    // de la sesión, nunca sobre un email que llegue en la URL.
    // ========================================================

    // Configuración de la barra lateral: qué módulos y en qué orden
    router.get('/modulos', protegerRuta, async (req, res) => {
        const resultado = await logica.obtenerModulos(req.usuario.email);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    router.put('/modulos', protegerRuta, async (req, res) => {
        const resultado = await logica.actualizarModulos(req.usuario.email, req.body && req.body.claves);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    // Datos de un módulo (listar / crear / borrar)
    router.get('/modulos/:clave/registros', protegerRuta, async (req, res) => {
        const resultado = await logica.listarRegistrosModulo(req.usuario.email, req.params.clave, {
            desde: req.query.desde,
            hasta: req.query.hasta,
            limite: req.query.limite
        });
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    router.post('/modulos/:clave/registros', protegerRuta, async (req, res) => {
        const { datos, fecha } = req.body || {};
        const resultado = await logica.crearRegistroModulo(req.usuario.email, req.params.clave, datos, fecha);
        if (resultado.exito) res.status(201).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    router.delete('/modulos/:clave/registros/:id', protegerRuta, async (req, res) => {
        const resultado = await logica.borrarRegistroModulo(req.usuario.email, req.params.clave, req.params.id);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    router.put('/modulos/:clave/registros/:id', protegerRuta, async (req, res) => {
        const { datos } = req.body || {};
        const resultado = await logica.actualizarRegistroModulo(req.usuario.email, req.params.clave, req.params.id, datos);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    // ========================================================
    // FOTO AL TICKET - leemos un ticket con IA y devolvemos
    // los productos. La clave de la IA NUNCA sale de aquí.
    // ========================================================
    router.post('/ticket', protegerRuta, async (req, res) => {
        const { imagen, mime } = req.body || {};
        const resultado = await ticket.leerImagen(imagen, mime);
        if (resultado.productos) res.status(200).json(resultado);
        else res.status(resultado.status || 400).json({ error: resultado.error });
    });

    // ========================================================
    // SPRINT 2 (PBI-27) - REGLAS DE LOS MÓDULOS
    // Una sola ruta: el nombre elige la regla y la lógica valida.
    // ========================================================
    router.post('/reglas/:nombre', protegerRuta, (req, res) => {
        const resultado = logica.aplicarRegla(req.params.nombre, req.body || {});
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    // ========================================================
    // SPRINT 2 - Resumen de la semana y exportar mis datos (todo o un módulo)
    // ========================================================
    router.get('/resumen', protegerRuta, async (req, res) => {
        const resultado = await logica.resumenSemanal(req.usuario.email, req.query.hoy);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    // Mi ciclo: predicción con los días apuntados
    router.get('/ciclo', protegerRuta, async (req, res) => {
        const resultado = await logica.analizarCiclo(req.usuario.email, req.query.hoy);
        if (resultado.exito) res.status(200).json(resultado);
        else res.status(400).json({ error: resultado.error });
    });

    router.get('/exportar', protegerRuta, async (req, res) => {
        const resultado = await logica.exportarDatos(req.usuario.email, req.query.formato || 'json', req.query.modulo || '');
        if (!resultado.exito) return res.status(400).json({ error: resultado.error });
        res.setHeader('Content-Type', resultado.tipo);
        res.setHeader('Content-Disposition', `attachment; filename="${resultado.nombre}"`);
        res.status(200).send(resultado.contenido);
    });

    return router;
}

module.exports = { crearRouter };
