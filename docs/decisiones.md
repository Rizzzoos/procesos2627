---
type: Decisiones
title: Decisiones de diseño
description: Qué se decidió, por qué y en qué estado está cada decisión.
timestamp: 2026-10-28
---

Las decisiones D-01 a D-05 recogen las tecnologías; D-06 y D-07 registran un cambio de enfoque en el proveedor de correo (queda la antigua, sustituida); D-08 a D-18, decisiones del producto y del proceso (D-14 sustituye a D-13). Los motivos de D-06, D-08, D-12 y D-13 los aportó la persona responsable del proyecto.

### D-01 — Express + Node.js para la API
- **Qué se decidió:** montar la API REST con Express sobre Node.js.
- **Por qué:** fuente: README, *Tecnologías elegidas* — "eficiencia y rapidez para construir la API REST", con JavaScript unificado en cliente y servidor.
- **Estado:** vigente.

### D-02 — MongoDB Atlas con Mongoose
- **Qué se decidió:** persistir en MongoDB Atlas usando Mongoose.
- **Por qué:** fuente: README, *Tecnologías elegidas* — "base de datos NoSQL flexible, ideal para persistir datos y evolucionar la estructura sin esquemas rígidos iniciales".
- **Estado:** vigente.

### D-03 — bcrypt para las contraseñas
- **Qué se decidió:** guardar contraseñas solo como hash con bcrypt.
- **Por qué:** fuente: README, *Tecnologías elegidas* — "alta seguridad y robustez frente a ataques".
- **Estado:** vigente.

### D-04 — Sesión con JWT en cookie httpOnly
- **Qué se decidió:** la sesión viaja en una cookie httpOnly con un JWT, no en almacenamiento del navegador.
- **Por qué:** fuente: README, *Tecnologías elegidas* — "mantener la sesión del usuario de forma segura entre recargas de página".
- **Estado:** vigente.

### D-05 — Frontend en HTML/CSS/JS vanilla
- **Qué se decidió:** sin frameworks de interfaz; diseño *glassmorphism* a mano.
- **Por qué:** fuente: README, *Tecnologías elegidas* — "mantener el control total de la capa de presentación y aplicar el diseño *glassmorphism* sin la sobrecarga de un framework complejo".
- **Estado:** vigente.

### D-06 — Resend como proveedor de correo (primera opción)
- **Qué se decidió:** enviar el correo de confirmación con Resend: el PR #5 introdujo `servidor/correo.js` con la variable `RESEND_API_KEY` y la llamada a la API de Resend.
- **Por qué:** parecía lo más sencillo de integrar de los dos al empezar (motivo aportado por la persona responsable).
- **Estado:** **sustituida por D-07** (evidencia: el PR #6 reescribe `correo.js` para usar Brevo y deja Resend como alternativa).

### D-07 — Brevo como proveedor de correo (opción vigente)
- **Qué se decidió:** Brevo como proveedor principal de correo, con Resend como alternativa por variable de entorno.
- **Por qué:** fuente: README — "El modo gratuito de Resend solo permite enviar al correo de la cuenta" y "Brevo permite usar un correo normal como remitente verificado, sin dominio y sin coste".
- **Estado:** vigente.

### D-08 — OAuth de Google con *authorization code* y fetch nativo
- **Qué se decidió:** flujo de authorization code + intercambio por perfil con `fetch` de Node, sin librerías de OAuth (`servidor/oauth.js`).
- **Por qué:** mantener el mínimo de dependencias: menos librerías de terceros en algo tan sensible (motivo aportado por la persona responsable).
- **Estado:** vigente.

### D-09 — Las cuentas creadas con Google nacen confirmadas
- **Qué se decidió:** quien entra con Google no recibe correo de confirmación; su cuenta se crea ya activa (o se activa si estaba pendiente).
- **Por qué:** fuente: README, sección OAuth — "Google ha verificado el correo".
- **Estado:** vigente.

### D-10 — Registro con cuenta pendiente y token de un solo uso (24 h)
- **Qué se decidió:** al registrarse la cuenta nace `confirmada: false` con un token aleatorio de un solo uso que caduca en 24 h; `GET /api/confirmar` lo valida, activa y consume.
- **Por qué:** fuente: la spec §4.1 exige que "hasta que confirma su correo, la cuenta queda en estado pendiente y no puede iniciar sesión"; el mecanismo está descrito en el README.
- **Estado:** vigente.

### D-11 — Reenvío automático si la cuenta sigue pendiente
- **Qué se decidió:** registrarse de nuevo con un correo que ya tiene cuenta pendiente no bloquea: se genera un token nuevo y se reenvía el correo.
- **Por qué:** fuente: README — "nadie se queda sin salida si un envío falla".
- **Estado:** vigente.

### D-12 — Administrador inicial creado automáticamente al arrancar
- **Qué se decidió:** al arrancar el servidor se asegura la existencia del administrador inicial (con reintento si la base de datos tarda), a partir de variables de entorno.
- **Por qué:** era la opción más simple, y la spec §4.2 admite expresamente la vía de variable de entorno entre las posibles (motivo aportado por la persona responsable).
- **Estado:** vigente.

### D-13 — Despliegue manual en Cloud Run
- **Qué se decidió:** el deploy se lanza a mano con `gcloud` (no hay paso de despliegue en el workflow de CI).
- **Por qué:** la persona responsable no sabía todavía cómo enganchar GitHub con Cloud Run, así que se quedó manual de momento.
- **Estado:** **sustituida por D-14** (Sprint 2). Era contraria a la spec §7.2 (despliegue continuo, "no se despliega a mano").

### D-14 — Despliegue continuo con GitHub Actions
- **Qué se decidió:** añadir al workflow de CI un trabajo `desplegar` que, en cada push a `main` y solo si pasan las pruebas, despliega en Cloud Run con `google-github-actions/deploy-cloudrun` (desde el código fuente) y comprueba que la URL pública responde.
- **Por qué:** la spec §7.2 exige que cada cambio integrado se despliegue solo. Se autentica con la clave de una cuenta de servicio guardada como secreto de GitHub (`GCP_SA_KEY`) porque es la opción más sencilla de montar; Workload Identity Federation (sin claves) queda como mejora posible.
- **Estado:** vigente desde el Sprint 2.

### D-15 — El login dice qué ha fallado: el correo o la contraseña
- **Qué se decidió:** cuando el inicio de sesión falla, el mensaje dice exactamente qué está mal: «No existe ninguna cuenta con este correo», «Contraseña incorrecta» o «Tu cuenta aún no está confirmada», en vez de un único mensaje global del tipo «algo ha fallado».
- **Por qué:** decidido en clase (Sprint 2). La persona sabe qué corregir sin adivinar: si se equivocó al escribir el correo o la contraseña, o si le falta confirmar la cuenta. Junto con el botón del ojo para ver la contraseña, reduce los intentos fallidos.
- **Riesgo asumido:** el mensaje revela si un correo tiene cuenta en Dasna (enumeración de usuarios). Se acepta porque la contraseña sigue protegida con bcrypt (D-03) y no basta con saber el correo para entrar. Si hiciera falta reforzarlo: limitar intentos por IP o volver al mensaje genérico «correo o contraseña incorrectos».
- **Estado:** vigente.

### D-16 — Recuperar la contraseña con un enlace de un solo uso (1 h)
- **Qué se decidió:** «¿Has olvidado tu contraseña?» manda por correo un enlace con un token aleatorio de 32 bytes que caduca en 1 hora y solo sirve una vez. En la base de datos se guarda el **hash SHA-256** del token, no el token. Al elegir la contraseña nueva, la cuenta queda además confirmada (abrir el correo lo demuestra).
- **Por qué:** es el mecanismo habitual y reutiliza el proveedor de correo de D-07. Guardar solo el hash impide usar el enlace a quien lea la base de datos; 1 hora (frente a las 24 h de la confirmación, D-10) porque el enlace permite cambiar la contraseña.
- **Mensaje al pedirlo:** siempre el mismo, exista o no la cuenta («Si hay una cuenta con ese correo, te hemos enviado un enlace…»), para que esta pantalla no sirva para probar correos.
- **Estado:** vigente desde el Sprint 2 (PBI-29).

### D-17 — Mi ciclo: módulo opcional y predicción con reglas sencillas
- **Qué se decidió:** el módulo *Mi ciclo* no viene activado de fábrica: se elige en el primer uso o en «Elegir módulos». La predicción la hace el servidor (`analizarCiclo` en `reglas.js`) con reglas que se pueden explicar: duración media de los últimos 6 ciclos (28 días si aún no hay ninguno), ovulación 14 días antes de la próxima regla, ventana fértil de 5 días antes a 1 después, y un síntoma es «patrón» si aparece en al menos la mitad de los ciclos completos (mínimo 2). La confianza sube con el número de ciclos y baja si varían mucho.
- **Por qué:** con pocos datos un modelo estadístico más complejo no sería mejor, y estas reglas se pueden comprobar con tests (*C1–C7*) y explicar a la usuaria («ciclo de 28 días de media · 4 ciclos · confianza alta»). Son datos de salud muy sensibles: no se activan para nadie que no los pida, viven solo en sus registros y se borran con la cuenta.
- **Límite:** la app avisa de que es una estimación y no sirve como método anticonceptivo.
- **Estado:** vigente desde el Sprint 2 (PBI-30).

### D-18 — Web Push: el cliente calcula los avisos y el servidor los manda
- **Qué se decidió:** cada módulo sigue calculando sus avisos en el cliente (como antes), pero si la persona activa *Avisos con la app cerrada* en el menú de su cuenta, la lista se guarda en el servidor (`PUT /api/avisos/:nombre`, colección `avisos`) junto con la suscripción del navegador (colección `suscripciones`). Un trabajo de **Cloud Scheduler** llama cada 5 minutos a `POST /api/push/enviar` (protegido con la cabecera `X-Clave-Cron`), que manda por Web Push los avisos que ya tocan y los borra. Las claves VAPID y la clave del cron viven solo en `.env` y en las variables de Cloud Run.
- **Por qué:** Cloud Run se apaga cuando no hay peticiones, así que un temporizador dentro del servidor no sirve; el trabajo programado lo despierta. Reutilizar los avisos que ya calcula cada ficha evita duplicar las reglas en el servidor. Los avisos con más de 2 h de retraso se descartan y las suscripciones caducadas (404/410) se borran solas.
- **Límite:** en iPhone solo funciona con Dasna instalada en la pantalla de inicio (iOS 16.4 o posterior). Los avisos se recalculan al abrir la app (el diario, 7 días por delante).
- **Puesta en marcha (16/11):** variables `VAPID_PUBLICA`, `VAPID_PRIVADA` y `CRON_CLAVE` en el servicio de Cloud Run y trabajo `dasna-avisos` en Cloud Scheduler (`europe-west1`, `*/5 * * * *`, hora de Madrid). El endpoint responde 403 sin la clave.
- **Estado:** vigente desde el Sprint 2 (PBI-24).

### D-19 — Confiar en un solo proxy para saber la IP
- **Qué se decidió:** Express usa `trust proxy` con valor 1 (`PROXIES_DE_CONFIANZA` en `servidor/limite.js`): solo se cree la dirección que añade Cloud Run al final de `X-Forwarded-For`.
- **Por qué:** con `true`, cada petición podía inventarse una IP y saltarse el límite de intentos (issue #27).
- **Límite:** si se pusiera otro proxy delante, habría que subir el número.
- **Estado:** vigente desde el Sprint 4 (PR #38).

### D-20 — El correo se guarda siempre en minúsculas
- **Qué se decidió:** `normalizarEmail()` quita espacios y pasa a minúsculas el correo antes de guardarlo o buscarlo.
- **Por qué:** para MongoDB, «Ana@x.com» y «ana@x.com» son distintos y se abrían dos cuentas (issue #31). Hacerlo al entrar en la lógica evita búsquedas especiales en cada consulta.
- **Estado:** vigente desde el Sprint 4 (PR #39).

### D-21 — Cambiar la contraseña cierra las sesiones abiertas
- **Qué se decidió:** la cuenta guarda cuándo se cambió la contraseña y `protegerRuta` rechaza las sesiones anteriores. El rol se lee de la base de datos, no del token.
- **Por qué:** un JWT vale hasta que caduca; si alguien había entrado con la contraseña antigua, seguía dentro hasta 2 h (issue #36).
- **Coste:** una consulta a la base de datos por petición protegida. Si la base falla se responde 503 y no se deja pasar.
- **Estado:** vigente desde el Sprint 4 (PR #40). Completa D-04.

### D-22 — Verificación en dos pasos opcional, con TOTP
- **Qué se decidió:** quien entra con contraseña puede activar códigos de 6 cifras (RFC 6238), hechos con `node:crypto` y sin dependencias nuevas. Al activarla se dan 10 códigos de recuperación de un solo uso.
- **Por qué:** protege la cuenta aunque se filtre la contraseña (issue #30). Los códigos de recuperación evitan quedarse fuera al perder el móvil.
- **Token de reto:** tras la contraseña se da un token de 5 min para enviar el código. Se firma con otra clave y `protegerRuta` rechaza cualquier token con `proposito`, así que no sirve como sesión.
- **Claves:** las del reto y del cifrado se derivan de `JWT_SECRET` con HKDF, para no añadir variables de entorno. Si se cambia `JWT_SECRET`, los códigos de la app dejan de valer y hay que usar uno de recuperación.
- **Google:** no se pide a quien entra con Google, que tiene su propia verificación.
- **Estado:** vigente desde el Sprint 4 (PR #42).

### D-23 — El servidor valida los campos de todos los módulos
- **Qué se decidió:** `validarDatosModulo()` comprueba en cada módulo lo mismo que pide su formulario; los campos opcionales pueden faltar.
- **Por qué:** una petición hecha a mano podía guardar datos que la pantalla no sabe mostrar (issue #24). Se comprueba lo mínimo para no rechazar registros antiguos al editarlos.
- **Estado:** vigente desde el Sprint 4 (PR #43).
