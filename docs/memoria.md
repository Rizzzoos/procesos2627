---
type: Memoria
title: Memoria del proyecto
description: Resumen de los cuatro sprints de Dasna, con el resultado de cada uno y el estado final.
timestamp: 2026-12-28
---

# Memoria de Dasna

**Dasna** es una aplicación web para organizar el día a día: estudio, eventos, comidas, agua, sueño, gastos, viajes, diario y otros módulos que cada persona activa o quita. Se instala en el móvil como una app y está publicada en <https://procesos2627-817509698728.europe-west1.run.app>.

Está hecha con Node.js y Express, MongoDB Atlas y HTML, CSS y JavaScript sin framework. El servidor se divide en tres capas: API, lógica y datos.

| Sprint | Fechas (2026) | En una frase | Pruebas al cerrar |
|---|---|---|---|
| [1](sprint-1.md) | 11/10 – 28/10 | La base: usuarios, sesiones, base de datos y app en la nube | 22 |
| [2](sprint-2.md) | 28/10 – 17/11 | La app completa: módulos, avisos y despliegue automático | 69 |
| [3](sprint-3.md) | 24/11 – 10/12 | Colaborar con los compañeros | — |
| [4](sprint-4.md) | 21/12 – 28/12 | Cerrar issues, reforzar la seguridad y terminar la memoria | 95 |

## Sprint 1: la base

**Objetivo:** tener una aplicación desplegada con gestión de usuarios.

- Registro, inicio y cierre de sesión, y roles de usuario y administrador.
- Primero con los datos en memoria y después en MongoDB Atlas. Contraseñas con bcrypt y sesión en una cookie que JavaScript no puede leer.
- Confirmación de la cuenta por correo e inicio de sesión con Google.
- Código separado en capas, 22 pruebas e integración continua en GitHub.
- App en Google Cloud Run.

**Qué costó:** los servicios externos (correo y Google) se dejaron para el final. El despliegue era manual y al principio hubo cambios directos en `main`, sin pull request.

## Sprint 2: la app completa

**Objetivo:** cerrar lo que quedó a medias y convertir la base en una app útil.

- Los cálculos de los módulos pasan al servidor; el cliente solo muestra.
- Despliegue automático: cada cambio en `main` se publica si pasan las pruebas.
- Recuperar la contraseña por correo, y descargar los datos o eliminar la cuenta.
- Módulo *Mi ciclo* con predicción, resumen de la semana y franja «Hoy».
- Avisos aunque la app esté cerrada, límite de intentos de login y página de privacidad.
- Base de datos separada para las pruebas.

**Resultado:** todos los requisitos quedan hechos salvo el flujo de trabajo con ramas (PRO-01), parcial por los cambios directos del Sprint 1.

## Sprint 3: colaborar

**Objetivo:** aportar a los proyectos de los compañeros y atender lo que ellos aportaran al mío.

- **Lo que aporté:** 2 pull requests (uno ya integrado), 8 issues, 9 revisiones, 2 comentarios en commits y 4 propuestas en discusiones.
- **Lo que recibí:** 10 issues, 3 pull requests y 2 discusiones, además de revisiones en mis propios PR.
- **Lo que cambió en Dasna:** campos obligatorios en el servidor, iconos de los módulos en el calendario, opciones de la cookie de sesión en un solo sitio y guía para colaborar.

**Qué costó:** comprobar cada afirmación antes de publicarla, revisar código ajeno probándolo de verdad y contestar a tiempo.

## Sprint 4: cerrar

**Objetivo:** no dejar issues abiertas, mejorar la app y completar esta memoria.

- Se cierran las 6 issues que quedaban: contraseña de los registros pendientes, límite de intentos, correos con mayúsculas, cierre de sesiones, duplicar en Estudio y verificación en dos pasos.
- El servidor valida ya todos los módulos.
- Arreglos en Estudio para móvil y en los viajes sin fecha del calendario.

**Qué costó:** la verificación en dos pasos. Hubo que evitar que el permiso temporal que se da tras la contraseña sirviera como sesión, y dar códigos de recuperación para quien pierda el móvil.

## Estado final

- **Requisitos:** todos hechos menos PRO-01, parcial por el historial del Sprint 1. Detalle en [requisitos.md](requisitos.md).
- **Calidad:** 95 pruebas automáticas que se ejecutan en cada cambio. El cliente se prueba a mano.
- **Issues abiertas:** ninguna.
- **Pendiente para el futuro:** compartir un módulo con otra persona, desplegar sin clave guardada en GitHub y unificar el cálculo de fechas del calendario y los avisos. Está en el [backlog](backlog.md).

## Dónde está cada cosa

[Arquitectura](arquitectura.md) · [Decisiones](decisiones.md) · [Procesos de trabajo](procesos.md) · [Cronología](log.md) · [Backlog](backlog.md)
