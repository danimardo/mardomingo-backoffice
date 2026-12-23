# Implementation Plan: Invitaciones de usuarios con saldo de regalo

**Branch**: `009-invitaciones-usuarios` (incluye `008-limite-cargo-api`) | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

El administrador invita por correo desde la sección de usuarios; la persona crea su cuenta verificada con un enlace de un solo uso y recibe
el saldo en la misma transacción. `accounts` es dueña de las invitaciones; `credits` abona y marca el regalo. Todo aditivo: tres tablas
nuevas y ningún cambio en `/api/v1`. Decisiones en [research.md](./research.md). Cubre BE-FR-108 a 112 (`Historias.md` 5.20).

## Technical Context

**Language/Version**: TypeScript 6, Node 24.21.0, SvelteKit 2 / Svelte 5 (sin cambios)

**Primary Dependencies**: Better Auth 1.7.7 (`better-auth/crypto`), Zod 4, Drizzle 0.45. **Ninguna dependencia nueva.**

**Storage**: SQLite; migración aditiva `0024` ([data-model.md](./data-model.md))

**Testing**: Vitest (unit, componente, integración, http) y Playwright para el flujo crítico de aceptación, también sin JavaScript

**Project Type**: servicio web (monolito modular)

**Performance Goals**: las de la web; volumen de invitaciones de decenas, una a una

**Constraints**: alta y abono todo o nada; sin correos ni enlaces en logs ni auditoría; 320 px; WCAG 2.2 AA

**Scale/Scope**: 4 páginas nuevas, 1 correo, 3 tablas

## Constitution Check

| Principio               | Evaluación                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Dinero               | **Cumple.** Enteros en µc; regalo en la misma `BEGIN IMMEDIATE` que el alta; `gift_buckets.invitation_id` único; ledger solo de inserción.                                                    |
| II. Privacidad          | **Cumple.** Correo y mensaje se anulan al aceptar o a los 30 días; auditoría y logs sin ellos; información en el propio correo. Textos legales: borrador.                                     |
| III. Seguridad          | **Cumple según ADR 0015** (lectura de «tokens propios», por confirmar). Contraseña con el hasher de Better Auth; token de un solo uso guardado como resumen; anti-enumeración; límite por IP. |
| IV. Monolito modular    | **Cumple** (Architecture Check).                                                                                                                                                              |
| V. Test-first           | **Cumple.** Dominio e integración (dinero, concurrencia, antiabuso) antes de implementar.                                                                                                     |
| VI. Contrato            | **No aplica a la API.** Formularios con Zod; contrato de rutas en `contracts/`.                                                                                                               |
| VII, VIII, X            | **Cumple.** Sin código por app ni servicios nuevos. Plazos fijados por la spec como constantes del dominio; el límite por IP reutiliza un ajuste.                                             |
| IX y XIII. Interfaz     | **Cumple.** Componentes existentes (`DataTable` con orden, `Pagination`, `ConfirmationSummary`, campos); sin componentes ni tokens nuevos.                                                    |
| XI. Logs                | **Cumple.** Eventos `accounts.invitation.*`, sin correo, mensaje ni token.                                                                                                                    |
| XII. Fronteras de tipos | **Cumple.** Zod en formularios; sin `as` ni `z.coerce`.                                                                                                                                       |

Sin violaciones. Revalidado tras el diseño: sin cambios.

## Architecture Check

- [x] Constitution Check sin violaciones.
- [x] Ficheros en su sitio (abajo).
- [x] **Aristas nuevas: ninguna.** `accounts` ya puede usar `audit`, `notifications`, `legal`, `credits` y `apps` por su `index.ts`. `privacy` y
      `stats` leen o purgan por el `index.ts` de `accounts` y `credits`. La nueva dependencia en ejecución `accounts` → `audit` para las
      invitaciones ya está permitida (la usa `admin-users.ts`).
- [x] Dueños: `invitations` → `accounts`; `gift_buckets` y `daily_cap_exemptions` → `credits`. Sin lecturas de tablas ajenas.
- [x] Las transacciones las abre el servicio de invitaciones; las de `credits` y `audit` quedan anidadas como puntos de guardado. El hash de la
      contraseña y el correo van fuera.
- [x] Reutiliza `requireReason`, `ipRateLimited`, `recordAcceptances`, `recordEntry`, `sendAccountEmail`, `renderLayout`, `eurCentsOfCredits`,
      `DataTable`, `Pagination`.
- [x] Abstracciones nuevas: ninguna general; `domain/invitation.ts` (estados y plazos) y `credits/domain/gift.ts` (caducidad).
- [x] Eventos en `accounts/events.ts` y `credits/events.ts`; motivo `invitation` en `notifications/events.ts`.
- [x] Tests según `Historias.md` 15; lista de borrado de `erasure-callers` revisada.
- [x] Interfaz: `resolve()`, filtros GET, sin JavaScript; estados vacío, error, sin permiso y enlace no válido; UX-09, UX-13.
- [x] Seguridad: `accessFor(…, 'admin')` en cada `load` y action; modelos de vista sin `token_hash`.
- [x] Impacto: `credits` (presentación de bolsas y movimientos), `privacy` (retención, borrado, exportación), `stats`, `notifications`,
      `hooks.server.ts` y SEO (cabeceras de `/invitacion`). OpenAPI sin cambios: el `type` de movimientos no se expone en `/api/v1`.
- [x] No rompe reglas. ADR 0015 registra el token propio y la escritura directa del alta.

## Project Structure

```text
specs/009-invitaciones-usuarios/   spec, plan, research, data-model, contracts/web-routes, quickstart, tasks
src/lib/server/features/accounts/  domain/invitation.ts, invitations.ts, invitations-repository.ts, schema.ts, events.ts,
                                   index.ts, erasure.ts, stats-facts.ts
src/lib/server/features/credits/   domain/{gift,daily-cap}.ts, service.ts, repository.ts, schema.ts, admin-buckets.ts,
                                   stats-facts.ts, events.ts, index.ts
src/lib/server/features/notifications/  emails/{invitation,layout}.ts, service.ts, events.ts
src/lib/server/features/{privacy,stats}/ service.ts
src/lib/schemas/accounts/invitation.ts
src/routes/(web)/admin/usuarios/{invitar,invitaciones,invitaciones/[id]}/
src/routes/(web)/(public)/invitacion/
messages/es.json · src/lib/format/labels.ts · drizzle/0024_*.sql
docs/adr/0015-*.md · docs/operaciones/migraciones.md
```

**Structure Decision**: monolito existente; sin carpetas nuevas fuera de las rutas.

## Riesgos

- Cuenta registrada por un tercero con el correo invitado: verificarla no abona nada; el enlace fija contraseña nueva y cierra las
  sesiones (IN-FR-030, R-11).
- Saldo sin caducidad como fecha centinela (R-04); volver a una imagen anterior muestra el año 9999 y no respeta la exención del tope.
- El enlace puede quedar en el registro de accesos del proxy (R-02).
- Base jurídica del correo a una persona sin cuenta: pendiente del profesional legal; publicar los textos es del propietario.

## Complexity Tracking

Sin violaciones que justificar.
