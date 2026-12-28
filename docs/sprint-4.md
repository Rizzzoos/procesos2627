---
type: Sprint
title: Sprint 4
description: Cierre de las issues abiertas por los compañeros, mejoras de la app y memoria del proyecto.
timestamp: 2026-12-28
---

- **Objetivo:** cerrar todas las issues abiertas en el repositorio, añadir mejoras a la app y completar la memoria.
- **Fechas:** del 21/12 al 28/12 de 2026.
- **Resultado:** 7 PR integrados (#37 a #43) y ninguna issue abierta. Pruebas: `npm test`, 95/95.

## Issues cerradas

| Issue | Propuesta por | Qué cambia | PR | Pruebas |
|---|---|---|---|---|
| #35 | JoseManuelR2 | Al repetir un registro pendiente, vale la contraseña nueva y no la primera | [#37](https://github.com/Rizzzoos/procesos2627/pull/37) (suyo) | *2b* |
| #27 | B1lly05 | El límite de intentos ya no se salta inventando la cabecera `X-Forwarded-For` | [#38](https://github.com/Rizzzoos/procesos2627/pull/38) | *L4* |
| #31 | laura080504 | El correo se guarda en minúsculas: con otras mayúsculas ya no se abre otra cuenta | [#39](https://github.com/Rizzzoos/procesos2627/pull/39) | *2c* |
| #36 | JoseManuelR2 | Al cambiar la contraseña se cierran las sesiones abiertas; el rol se lee de la base de datos | [#40](https://github.com/Rizzzoos/procesos2627/pull/40) | *Recuperar 4*, *Sesión 1–3* |
| #28 | 777alvertooo | Botón «Duplicar» en Estudio: mueve los recordatorios y el plan con la fecha | [#41](https://github.com/Rizzzoos/procesos2627/pull/41) | a mano, en el navegador |
| #30 | JoseManuelR2 | Verificación en dos pasos opcional, con códigos de recuperación | [#42](https://github.com/Rizzzoos/procesos2627/pull/42) | *TOTP 1–10* |

## Mejoras propias

En el [PR #43](https://github.com/Rizzzoos/procesos2627/pull/43):

- El servidor comprueba los campos obligatorios de todos los módulos. Desde el Sprint 3 solo lo hacía en ahorros, gimnasio y comidas.
- En móvil, la tarjeta «Pendientes» de Estudio ya no se sale de la pantalla.
- Un viaje de «Quiero ir» no marca en el calendario el día en que se apuntó.

En el PR #42, además, la duración de la sesión (2 h) pasó a estar en una sola constante.

## Comprobaciones fuera de las pruebas automáticas

- **Límite de intentos (#27), en la app desplegada:** 11 intentos fallidos con una IP inventada distinta cada vez. Los 10 primeros dieron 400 y el 11.º, 429. Desde otra red se podía entrar con normalidad.
- **Correos (#31):** de las 12 cuentas que había, una tenía mayúsculas. Se pasó a minúsculas después de desplegar el cambio.
- **Dos pasos (#30), en el navegador con la base de pruebas:** activar, código incorrecto, entrar con un código de recuperación, comprobar que no vale dos veces y desactivar.
- **Duplicar (#28) y mejoras, en el navegador con la base de pruebas:** la tarea original no cambia y las pantallas siguen guardando con la validación nueva.

## Límites conocidos

- La activación de los dos pasos enseña la clave en texto y un enlace para el móvil, sin código QR.
- El límite de intentos se guarda en memoria: vale para una sola instancia de Cloud Run.
- El cliente no tiene pruebas automáticas; sus cambios se prueban a mano.

Decisiones del sprint: D-19 a D-23 en [decisiones.md](decisiones.md). Lo que queda pendiente está en el [backlog](backlog.md).
