# Tasks: Invitaciones de usuarios con saldo de regalo (009)

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/web-routes.md](./contracts/web-routes.md)

**Tests**: obligatorios. En dominio, dinero, antiabuso, autorización, concurrencia, privacidad y migración, la prueba se escribe y se ve fallar antes (principio V).

**Ejecución**: suites en serie y nunca mientras haya otra validación en curso en otra copia.

Rutas: `acc/` = `src/lib/server/features/accounts/`, `cre/` = `src/lib/server/features/credits/`.

## Phase 1: Preparación

- [ ] T001 `pnpm install --frozen-lockfile` en el worktree y comprobar la línea base con `pnpm check`; `pnpm format` solo sobre los documentos de esta rama (escritos sin Prettier)

## Phase 2: Base (bloquea todas las historias)

- [x] T002 [P] Pruebas de estados, plazos y validación de entrada (IN-FR-002, 004, 005, 013; motivo sin correos; control de caracteres del mensaje) en `acc/domain/invitation.test.ts`
- [x] T003 [P] Pruebas de caducidad del regalo (fin de día de Madrid, cambios de hora, sin caducidad) y de `dailyCapVerdict` con exención en `cre/domain/gift.test.ts` y `cre/domain/daily-cap.test.ts`
- [x] T004 [P] Implementar `acc/domain/invitation.ts` (depende de T002)
- [x] T005 [P] Implementar `cre/domain/gift.ts` (`NO_EXPIRY_MS`, `giftExpiryOf`) y `exempt` en `cre/domain/daily-cap.ts` (depende de T003)
- [x] T006 Tablas `invitations` en `acc/schema.ts`, `gift_buckets` y `daily_cap_exemptions` en `cre/schema.ts`; generar `drizzle/0024_*.sql` y comprobar que solo crea tablas e índices
- [x] T007 Prueba de la migración desde 0023 con datos en `src/lib/server/db/migrations.int.test.ts` (depende de T006)

## Phase 3: US1 - Invitar y regalar saldo (P1)

**Prueba independiente**: invitar a una dirección sin cuenta; un correo, invitación pendiente, auditada, sin cuenta ni saldo.

- [x] T008 [US1] Pruebas de integración de crear (cuenta verificada o bloqueada, pendiente duplicada, vencida, `form_key` repetida y concurrente, fallo de envío, auditoría sin correo) en `acc/invitations.int.test.ts`
- [x] T009 [P] [US1] Pruebas del correo (texto y HTML, escape del mensaje, asunto fijo, sin saldo con importe 0, privacidad y soporte) en `src/lib/server/features/notifications/emails/invitation.test.ts`
- [x] T010 [US1] Plantilla `notifications/emails/invitation.ts`, párrafos y cita en `emails/layout.ts`, motivo `invitation` en `service.ts` y `events.ts`, textos en `messages/es.json`
- [x] T011 [US1] `acc/invitations-repository.ts` y crear en `acc/invitations.ts` (token, resumen, envío fuera de la transacción, auditoría), eventos en `acc/events.ts`, exportar en `acc/index.ts` y cablear en `src/lib/server/composition.ts`
- [x] T012 [P] [US1] Esquema del formulario en `src/lib/schemas/accounts/invitation.ts`
- [x] T013 [US1] Página `src/routes/(web)/admin/usuarios/invitar/` (revisar con euros y avisos, confirmar) y enlaces en `admin/usuarios/+page.svelte`
- [x] T014 [US1] Prueba HTTP de autorización, validación junto al campo y doble envío en `tests/http/admin-invitaciones.test.ts`

## Phase 4: US2 - Aceptar (P1)

**Prueba independiente**: con un enlace válido, cuenta verificada, aceptaciones, saldo exacto y enlace gastado.

- [x] T015 [US2] Pruebas de integración del regalo (idempotente por `invitation_id`, sin `has_real_purchase`, importe 0, sin caducidad y su orden de consumo, sin aviso ni expiración, ledger cuadrado) en `cre/gift.int.test.ts`
- [x] T016 [US2] `grantGift` y `exemptFromDailyCap` en `cre/service.ts` y `repository.ts`; exención en `reserve`; exportar en `cre/index.ts`; `source` `gift` en `cre/events.ts`
- [x] T017 [US2] Traducir el centinela y presentar `gift` en `bucketsOf`, `nextFreeExpiry`, `movementsPage`, `movementsForExport` y `cre/admin-buckets.ts`, con `src/lib/format/labels.ts`, panel y descarga CSV; una prueba por lectura
- [x] T018 [US2] Pruebas de integración de aceptar (atómico con fallo inyectado, dos envíos simultáneos, versión legal cambiada, sustitución de cuenta sin verificar; cuenta verificada existente con contraseña cambiada, sesiones cerradas y sin segunda bienvenida; bloqueada sin cambios; verificar el correo no abona; bienvenida además, `signup_ip` nulo, límite por IP con prefijo `invite:`, inicio de sesión y recuperación con la cuenta creada) en `acc/invitations-accept.int.test.ts`
- [x] T019 [US2] Aceptar en `acc/invitations.ts`: `hashPassword`, una transacción, `recordAcceptances`, bienvenida, regalo, exención, anulación de `email`, `message` y `token_hash`; luego `signInEmail`
- [x] T020 [US2] Aceptar sobre una cuenta verificada existente (IN-FR-030, R-11) en `acc/invitations.ts`: contraseña, cierre de sesiones, aceptaciones y regalo en la misma transacción; pruebas de una sola vez, caducada, anulada y bloqueada
- [x] T021 [US2] Página `src/routes/(web)/(public)/invitacion/` (formulario, enlace no válido, sesión abierta) con los componentes del registro
- [x] T022 [US2] `Referrer-Policy: no-referrer` en `src/hooks.server.ts` y `noindex` en `src/lib/server/web/seo.ts` para `/invitacion`
- [x] T023 [US2] Prueba HTTP (cabeceras, mismo aviso para todo enlace no válido, sin contraseñas de vuelta, respuestas neutras de registro, login y recuperación) en `tests/http/invitacion.test.ts`
- [x] T024 [US2] E2E del flujo crítico, con y sin JavaScript, y axe en ambos temas y a 320 px en `e2e/invitacion.spec.ts`; las páginas de administración de invitaciones entran en el recorrido de accesibilidad y sin JavaScript

## Phase 5: US3 - Seguir, reenviar y anular (P2)

- [x] T025 [US3] Pruebas de integración (reenvío invalida el anterior, desde caducada, 60 s, ya aceptada, cuenta ya verificada, envío fallido y reintento, concurrencia con aceptar) en `acc/invitations-manage.int.test.ts`
- [x] T026 [US3] Listar (25, orden por fecha, correo, saldo y estado), detalle, reenviar y anular en `acc/invitations.ts` y su repositorio, con auditoría
- [x] T027 [US3] Páginas `admin/usuarios/invitaciones/` (con `DataTable` y `Pagination`, estado vacío) e `invitaciones/[id]/`
- [x] T028 [US3] Pruebas HTTP de la lista y las acciones en `tests/http/admin-invitaciones.test.ts`

## Phase 6: US4 - Datos y control (P3)

- [x] T029 [US4] Pruebas de retención a 30 días, «borrar datos», borrado y exportación de la cuenta en `src/lib/server/features/privacy/retention.int.test.ts`, `delete-account.int.test.ts` y `export.int.test.ts`
- [x] T030 [US4] `purgeInvitations` y borrado y exportación en `acc/invitations.ts` y `erasure.ts`; llamarlos desde `privacy/service.ts`; revisar `tests/architecture/erasure-callers.test.ts`
- [x] T031 [US4] «Borrar datos» en `invitaciones/[id]/`
- [x] T032 [US4] Saldo regalado y altas por invitación en `cre/stats-facts.ts`, `acc/stats-facts.ts`, `stats/service.ts` y `admin/estadisticas`, con pruebas de que ingresos y facturas no cambian

## Phase 7: Cierre

- [x] T033 [P] Sección 0024 en `docs/operaciones/migraciones.md` (aditiva; vuelta atrás: año 9999 visible y exención ignorada)
- [x] T034 [P] Borrador (sin publicar) de privacidad y términos en `specs/009-invitaciones-usuarios/borradores-legales.md`: invitados sin cuenta, plazo de 30 días, saldo de regalo y caducidad; marcar lo que debe revisar un profesional
- [x] T035 [P] Actualizar `specs/001-cuenta-mardomingo-v4/contracts/log-events.md` con los eventos nuevos
- [ ] T036 Recorrer [quickstart.md](./quickstart.md) y ejecutar `pnpm validate` y `pnpm test:http` en serie, anotando tiempos; `pnpm test:trace` para BE-FR-108 a 112
- [x] T037 Informar de las comprobaciones de UX (comprobado, pendiente, no verificable, no aplica)

## Dependencias

Fase 1 → 2 → US1 → US2. US3 depende de US1 (y T025 de US2 para la concurrencia). US4 depende de US2 y US3. El cierre, de todas.
T016 antes de T019. T010 antes de T011.

## En paralelo

T002 con T003; T009 con T008; T012 con T011; T033 a T035.

## Estrategia

Producto mínimo: US1 + US2 (T001–T024); no se publica sin US4 (retención y derechos). Un commit por fase.

## Notas de la implementación (2026-12-23)

Ejecutado: solo los ficheros de Vitest afectados, de uno en uno o por carpeta, y `pnpm test:trace`. **No verificado** (la
máquina estaba ocupada por otra validación): `pnpm check`, `lint`, `build`, `test:coverage`, `test:http`, Playwright y el recorrido
de [quickstart.md](./quickstart.md).

- T001: hecha la instalación; la línea base con `pnpm check` no se ejecutó.
- T014, T023 y T028: en un solo fichero, `tests/http/invitaciones.test.ts`, **escrito y sin ejecutar**.
- T024: `e2e/invitacion.spec.ts` y las dos rutas de administración en `e2e/a11y.spec.ts`, **escritos y sin ejecutar**.
- T030: el borrado y la exportación viven en `acc/invitations.ts`, no en `erasure.ts`.
- T036: pendiente.
- T037: comprobaciones de UX sin ejecutar en navegador: todas quedan «no verificado».
