---
description: 'Lista de tareas de la 008: cargo conocido y límite de cargo por petición'
---

# Tasks: Cargo conocido y límite de cargo por petición

**Input**: `specs/008-limite-cargo-api/`. **Tests**: obligatorios, antes del código. Rutas relativas a la raíz.

## Phase 1: Setup

- [x] T001 `pnpm install --frozen-lockfile` en el worktree.

## Phase 2: Foundational

- [x] T002 Reproducir y corregir `debt_cap` sin causa (`ai/service.ts`, `ai/debt-cap.int.test.ts`, `.specify/bugs/`), en commit propio.
- [x] T003 Migración aditiva `limit_absorbed_micro` en `ai/schema.ts` y `drizzle/0023_*.sql`, con prueba en `db/migrations.int.test.ts` y sección en `docs/operaciones/migraciones.md`.

## Phase 3: US1 · Cargo conocido (P1) (LC-FR-01 a 04, 16)

- [x] T004 [US1] Pruebas de la cadena en `ai/domain/idempotency.test.ts` y `ai/charge-known.int.test.ts`.
- [x] T005 [US1] `ai/domain/idempotency.ts` y `operationsByKey` en `ai/repository.ts`.
- [x] T006 [US1] `details.chargedMicro` y `originalChargedMicro` en `ai/service.ts`, `media.ts`, `speech.ts` y `contract.ts`.

## Phase 4: US2 · Límite por petición (P2) (LC-FR-05 a 10, 12, 15)

- [ ] T007 [US2] Pruebas de `ai/domain/request-limit.test.ts` y `ai/request-limit.int.test.ts` (rechazo, recorte, deuda, repetición, cuatro endpoints).
- [ ] T008 [US2] Código `CHARGE_LIMIT_EXCEEDED` en `shared/errors.ts`, `api/error-messages.ts`, `messages/es.json`, `api/error-examples.ts`.
- [ ] T009 [US2] `ai/domain/request-limit.ts`, `contract.ts`, ruta de transcripción, rechazo, recorte y eventos.

## Phase 5: US3 · Descubrimiento (P2) (LC-FR-11, 13)

- [ ] T010 [US3] `supportsMaxChargeMicro` en `api/app-status.ts` y `api/openapi.ts`, con prueba http en `tests/http/status-compat.test.ts`.
- [ ] T011 [US3] Contrato en `specs/001-cuenta-mardomingo-v4/contracts/{api-v1,log-events}.md`, OpenAPI, `docs/api/` (`pnpm docs:api`) y entorno de LexVox (`docs/operaciones/lexvox-configuracion.md`).

## Phase 6: US4 · Estadísticas (P3) (LC-FR-14)

- [ ] T012 [US4] `absorbedLimitMicro` en `ai/stats-facts.ts`, `stats/service.ts` y `/admin/estadisticas`, con prueba.

## Phase 7: Polish

- [ ] T013 Enmiendas a `Historias.md` (BE-FR-105 a 107, BE-FR-81, 54, 7.2, modelo de datos, sección 13) y `ARCHITECTURE.md`.
- [ ] T014 En serie: `pnpm verify:batch`, `test:coverage`, `test:http`, `lint`, `build`.

## Dependencias

T002 antes de T009. T003 antes de T009 y T012. US1 antes de US2 (la repetición gratuita no se limita).
