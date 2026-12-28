---
type: Sprint
title: Sprint 3
description: Colaboración entre repositorios, con lo aportado a otros proyectos y lo recibido en este.
timestamp: 2026-12-28
---

- **Objetivo:** colaborar en los repositorios de los compañeros (ideas, issues, revisiones y pull requests) y atender lo que ellos aportaran a Dasna.
- **Fechas:** del 24/11 al 10/12 de 2026.
- **Resultado en Dasna:** 6 PR integrados en `main` (#21, #22, #25, #26, #32 y #34), dos de ellos de compañeros. El [PR #37](https://github.com/Rizzzoos/procesos2627/pull/37), de otro compañero, se revisó aquí y se integró en el Sprint 4.

## Aportaciones a otros repositorios

| Tipo | Repositorio | Qué | Estado (28/12) |
|---|---|---|---|
| Pull request | PATRIK-21-ops/Proyecto_procesos | [PR #23](https://github.com/PATRIK-21-ops/Proyecto_procesos/pull/23): `npm ci` y `package-lock.json` en Docker y en el CI | integrado |
| Pull request | Luis-Lorenzo/Tablero | [PR #60](https://github.com/Luis-Lorenzo/Tablero/pull/60): el servidor no arranca en producción sin un secreto de sesión válido | abierto |
| Issue | jesussotos/Procesos2627 | [#29](https://github.com/jesussotos/Procesos2627/issues/29): base de datos y secreto dentro del repositorio | abierta |
| Issue | Luis-Lorenzo/Tablero | [#55](https://github.com/Luis-Lorenzo/Tablero/issues/55): secreto de sesión público en producción | abierta, con el PR #60 |
| Issue | ElenaOrganeroMaroto/kombina | [#26](https://github.com/ElenaOrganeroMaroto/kombina/issues/26): imagen sin validar en el armario | resuelta |
| Issue | AdrianMompo/macrolog-sprint1 | [#14](https://github.com/AdrianMompo/macrolog-sprint1/issues/14): completar el README | resuelta |
| Issue | laura080504/Procesos2627 | [#42](https://github.com/laura080504/Procesos2627/issues/42): todas las letras del calendario salían rojas | resuelta |
| Issue | PATRIK-21-ops/Proyecto_procesos | [#19](https://github.com/PATRIK-21-ops/Proyecto_procesos/issues/19): usar `package-lock.json` | resuelta |
| Issue | Isra393/despensa-inteligente | [#36](https://github.com/Isra393/despensa-inteligente/issues/36): no repetir a diario los alimentos ya caducados | abierta |
| Issue | Fernan196/proyecto-pis | [#40](https://github.com/Fernan196/proyecto-pis/issues/40): tiempo límite de turno | abierta |

Además, 9 revisiones de PR (Tablero #54, kombina #24, #25 y #37, 777alvertooo #26, macrolog #19, sdiaz23uclm #23, Procesos_MartaTosca #30 y SplitMate #41), 2 comentarios de línea en commits (Querencia y ProcesosSW) y 4 propuestas en discusiones (DanielPozM, laura080504, 777alvertooo y anitathecheetah).

## Recibido en Dasna

| Aportación | Quién | Qué se hizo |
|---|---|---|
| Issue #19 | jesussotos | URL pública en el README, plantillas y guía para colaborar ([PR #21](https://github.com/Rizzzoos/procesos2627/pull/21)) |
| Issue #20 | VelaElDios | Contraseña de MongoDB Atlas cambiada: la que quedaba en el historial ya no sirve |
| Revisión y sugerencia en el [PR #22](https://github.com/Rizzzoos/procesos2627/pull/22) | luisCebsoo | Sugerencia aceptada, con una prueba |
| Issue #24 | laura080504 | El servidor exige los campos obligatorios ([PR #25](https://github.com/Rizzzoos/procesos2627/pull/25)) |
| Revisión del PR #25 | AdrianMompo | Cambios pedidos: la máquina del gimnasio debía ser texto. Corregido con pruebas |
| [PR #26](https://github.com/Rizzzoos/procesos2627/pull/26) | laura080504 | Iconos de los módulos en el calendario, integrado |
| Revisión del [PR #32](https://github.com/Rizzzoos/procesos2627/pull/32) | 777alvertooo | Tres comentarios sobre el backlog, atendidos |
| Issue #33 y [PR #34](https://github.com/Rizzzoos/procesos2627/pull/34) | B1lly05 | Opciones de la cookie de sesión en un solo sitio, integrado |
| Issue #35 y PR #37 | JoseManuelR2 | La contraseña nueva se guarda al repetir un registro pendiente. Integrado en el Sprint 4 |
| Issues #27, #28, #30, #31 y #36 | B1lly05, 777alvertooo, JoseManuelR2 y laura080504 | Comprobadas y contestadas. Resueltas en el [Sprint 4](sprint-4.md) |
| Discusiones #23 y #29 | JoseManuelR2 y 777alvertooo | La #23 dio lugar a la issue #30. La #29 (compartir un módulo) está en el [backlog](backlog.md) |

## Dificultades y cómo se resolvieron

- **Revisar con pruebas, no solo leyendo.** En varias revisiones se quitó el arreglo para confirmar que las pruebas fallaban sin él.
- **Un error en una revisión.** En el PR #37 se dijo que el nombre se veía al entrar, y solo sale en la exportación de datos. Se [corrigió en el mismo hilo](https://github.com/Rizzzoos/procesos2627/pull/37#discussion_r4863362720).
- **Cambios que chocan entre sí.** En SplitMate, dos PR correctos por separado volvían a abrir el fallo al juntarse. Se avisó en la [revisión](https://github.com/B1lly05/SplitMate/pull/41#pullrequestreview-6250875019).
- **Respuestas tardías.** Las issues #27 y #28 tardaron días en tener respuesta; se contestaron el 9/12.
