# Implementation Plan: Cargo conocido y límite de cargo por petición en la API de IA

**Branch**: `008-limite-cargo-api` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Tres cambios aditivos en `ai`: (1) informar del cargo original en `409 DUPLICATE_REQUEST` y en la repetición gratuita, y
mantenerla gratuita hasta que haya una entrega; (2) campo opcional `maxChargeMicro` en los cuatro `/ai/*`, con rechazo
`413 CHARGE_LIMIT_EXCEEDED` antes de llamar al proveedor y recorte del cobro; (3) indicador `supportsMaxChargeMicro` en
`/app/status` y una cifra más en las estadísticas. Antes, la corrección del defecto `debt_cap` (commit propio, ya hecho).

## Technical Context

**Language/Version**: TypeScript 6, Node 24, SvelteKit 2 / Svelte 5 (versiones fijadas; sin cambios)

**Primary Dependencies**: Zod 4, Drizzle 0.45, better-sqlite3. **Ninguna dependencia nueva.**

**Storage**: SQLite; migración aditiva 0023: columna `ai_operations.limit_absorbed_micro` (ver [data-model.md](./data-model.md))

**Testing**: Vitest (unit, integración, http). Playwright no se ejecuta en esta rama (lo hace la sesión que integra).

**Project Type**: servicio web (monolito modular)

**Constraints**: aditivo; una petición sin campos nuevos produce el mismo cargo y la misma respuesta. Excepción decidida por el
propietario (LC-FR-16): un reintento que antes se volvía a cobrar tras una repetición gratuita fallida ahora es gratuito.

## Constitution Check

| Principio                  | Evaluación                                                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Dinero                  | **Cumple.** Enteros en µc; el recorte es una función pura; cobro, deuda y causa en la misma transacción `BEGIN IMMEDIATE`; nunca se cobra más que sin límite. |
| II y XI. Privacidad y logs | **Cumple.** Sin datos personales nuevos; eventos con identificadores, sin contenido ni importes.                                                              |
| III. Seguridad             | **Cumple.** El máximo lo fija el propio usuario y solo reduce su cargo; validado en la frontera.                                                              |
| IV. Monolito modular       | **Cumple** (Architecture Check).                                                                                                                              |
| V. Test-first              | **Cumple.** Dominio e integración antes de implementar.                                                                                                       |
| VI. Contrato               | **Cumple.** Esquemas Zod, OpenAPI, contrato en Markdown y ejemplos actualizados.                                                                              |
| VII, VIII, X               | **Cumple.** Sin literales de app, sin ajustes ni servicios nuevos.                                                                                            |
| IX y XIII. Interfaz        | **Cumple.** Una fila más en una lista `<dl>` existente de `/admin/estadisticas`; sin componentes ni estilos nuevos.                                           |
| XII. Fronteras             | **Cumple.** `z.int().positive()` en JSON; en el formulario, expresión regular y transformación, sin `z.coerce`.                                               |

Sin violaciones. Revalidado tras el diseño: sin cambios.

## Architecture Check

- [x] Cumple la constitución sin violaciones.
- [x] Ficheros nuevos en su sitio: `features/ai/domain/request-limit.ts` (regla pura), pruebas junto a la funcionalidad.
- [x] **Aristas nuevas: ninguna.** `ai` sigue usando `credits` y `pricing` por su `index.ts`; `stats` lee de `ai` como antes; el
      indicador se compone en `server/api/app-status.ts`.
- [x] Tablas nuevas: ninguna; la columna es de `ai_operations`, dueña `ai`.
- [x] Las transacciones las abre el servicio de `ai`; sin `await` dentro. `credits` no cambia.
- [x] Reutiliza `rowOf`, `reject`, `billAndClose`, `admissionOf`.
- [x] Abstracciones: `request-limit.ts` (comparar y recortar, probado al 100 %); la decisión de idempotencia pasa a recibir el
      historial de la clave para poder encontrar la ejecución de pago.
- [x] Eventos nuevos en `ai/events.ts`: `ai.charge.capped`, y el motivo `charge_limit_exceeded`.
- [x] Tests según Historias 15: unit (dominio), integración (dinero), http (contrato).
- [x] Interfaz: ver IX/XIII.
- [x] Seguridad: ver III.
- [x] Impacto: `stats` (cifra nueva), OpenAPI, `docs/api/`, `Historias.md`, `migraciones.md`.

## Project Structure

```text
src/lib/server/features/ai/   domain/{idempotency,request-limit}.ts, service.ts, media.ts, speech.ts,
                              contract.ts, repository.ts, schema.ts, events.ts, stats-facts.ts
src/lib/server/features/stats/service.ts
src/lib/server/api/           app-status.ts, openapi.ts, error-examples.ts, error-messages.ts
src/lib/server/shared/errors.ts
src/routes/api/v1/ai/transcribe/+server.ts
src/routes/(web)/admin/estadisticas/{+page.server.ts,+page.svelte}
messages/es.json
drizzle/0023_*.sql
```

## Complexity Tracking

Sin violaciones que justificar.
