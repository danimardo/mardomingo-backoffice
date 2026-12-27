# Tareas: ayudas por campo, primeros pasos y foto de perfil

**Entrada**: `specs/011-ayudas-guia-foto/` (spec, plan, research, data-model, contracts, quickstart)
**Requisitos**: BE-FR-127 a 131.

**Cada fase es un lote integrable por separado** y termina con su checkpoint (`Historias.md` 15.29): `pnpm verify:batch` y el test de
arquitectura, encadenados; no se marca como verificado lo que no se ejecute. Orden obligatorio: 1 → 2 → 3 → 4. Los lotes 5 y 6 son
independientes de todos.

Abreviaturas: `ADMIN` = `src/routes/(web)/admin`, `PANEL` = `src/routes/(web)/panel`, `PUB` = `src/routes/(web)/(public)`,
`FEAT` = `src/lib/server/features`.

## Fase 0: Preparación (antes del primer lote que se implemente)

- [x] T001 Confirmar que la spec 007 está integrada en `main`, poner la rama al día, releer `specs/007-idiomas-web/contracts/`,
      actualizar `specs/011-ayudas-guia-foto/contracts/inventario-ayudas.md` con los campos nuevos (idioma, moneda, traducciones) y
      comprobar en MDN las versiones de navegador que admiten `popover` (anotarlo en `research.md` R1)
- [x] T002 Pedir al propietario el visto bueno de las decisiones D1 a D9 de `spec.md`, de la constitución 3.6.0, del ADR 0017 y de los
      cambios del contrato visual; anotar las respuestas en `specs/011-ayudas-guia-foto/spec.md`

## Fase 1: Lote 1, componente, prueba y ayudas de Apps (US1, P1; bloquea los lotes 2 a 4)

**Prueba independiente**: en `/admin/apps`, abrir y cerrar ayudas con ratón y teclado, con y sin JavaScript.

- [x] T003 [US1] Test de componente en rojo en `src/lib/components/ui/FieldHelp.component.test.ts`: nombre «Ayuda sobre {subject}»,
      `type="button"`, `popovertarget`, panel `popover="auto"` con solo las partes presentes y botón cerrar
- [x] T004 [US1] Crear `src/lib/components/ui/FieldHelp.svelte` y el tipo `HelpContent` en `src/lib/shared/help.ts` según
      `contracts/ayuda.md`, con sus textos comunes en `messages/*.json`
- [x] T005 [US1] Añadir la propiedad `help` a `TextField`, `PasswordField`, `Select`, `Textarea`, `Checkbox`, `CheckboxGroup`,
      `OptionGroup`, `FileField` y `TranslationFields` en `src/lib/components/ui/`, con sus tests
- [x] T006 [US1] Test de arquitectura en rojo `tests/architecture/field-help.test.ts` (research R3): componentes de campo sin `help`,
      controles nativos sin `FieldHelp`, entradas de `src/lib/help/` sin uso; lista `PENDING` con los ficheros aún sin hacer, que falla
      si uno de la lista ya cumple o no existe
- [x] T007 [US1] Crear `src/lib/help/admin-common.ts` (motivo, confirmación, fechas, orden) y las claves `admin_help_*` en
      `messages/es.json`
- [x] T008 [US1] Ayudas y líneas visibles de `ADMIN/apps/+page.svelte` y `ADMIN/apps/[slug=appSlug]/+page.svelte` en
      `src/lib/help/admin-apps.ts`, según el inventario; verificar en el código cada consecuencia antes de escribirla
- [x] T009 [US1] Ayudas de `ADMIN/apps/[slug=appSlug]/operaciones/[key=operationKey]/+page.svelte` en `src/lib/help/admin-operations.ts`
- [x] T010 [US1] Ayudas de `ADMIN/apps/importar/+page.svelte` y `ADMIN/apps/[slug=appSlug]/predeterminados/` (incluida `copiar/`) en
      `src/lib/help/admin-app-file.ts`
- [x] T011 [US1] E2E en `e2e/ayudas.spec.ts`: abrir, cerrar (Escape, fuera, botón), una sola abierta, el formulario conserva lo
      escrito, `javaScriptEnabled: false`, 320 px; añadir una ayuda abierta a `e2e/a11y.spec.ts` en ambos temas
- [x] T012 [US1] Checkpoint del lote 1; anotar lo que no se pudo deducir en la columna «Pendiente» del inventario

## Fase 2: Lote 2, resto de administración (US1; depende del lote 1)

**Prueba independiente**: ningún fichero de `ADMIN` queda en `PENDING`.

- [x] T013 [US1] Medir el tamaño del HTML de `/admin/economia` antes y después y anotarlo en `research.md`
- [x] T014 [P] [US1] Ayudas por parámetro en `src/lib/help/admin-settings.ts` (una por clave de `SETTING_SCHEMAS`, propósito desde
      `admin_economy_explain_*` y las que falten; «recomendado» desde `DEFAULT_SETTINGS` pasado por el `load`, omitido en las claves
      pendientes del inventario) y ampliar el test de arquitectura para exigirlas
- [x] T015 [US1] Usarlas en `ADMIN/economia/+page.svelte` y `ADMIN/protecciones/+page.svelte` (y sus `+page.server.ts`), con la unidad
      como línea visible
- [x] T016 [P] [US1] Ayudas de `ADMIN/anuncios/+page.svelte`, `ADMIN/legal/+page.svelte` y
      `src/lib/components/admin/TranslationsForm.svelte` en `src/lib/help/admin-content.ts`
- [x] T017 [P] [US1] Ayudas de `ADMIN/usuarios/` (lista, ficha, `ajuste/`, `reembolso/`, `invitar/`, `invitaciones/[id]/`) en
      `src/lib/help/admin-users.ts`
- [x] T018 [P] [US1] Ayudas de `ADMIN/auditoria/`, `ADMIN/estadisticas/` y `ADMIN/facturacion/` en `src/lib/help/admin-reports.ts`
- [x] T019 [US1] Checkpoint del lote 2

## Fase 3: Lote 3, campos de usuario final (US2, P2; depende del lote 1)

**Prueba independiente**: acceso, registro, invitación y panel con ayudas en cada idioma activo.

- [x] T020 [US2] Test en `tests/architecture/help-wording.test.ts`: ninguna clave `help_*` de ningún idioma contiene términos de
      margen, coste o proveedor (lista por idioma, con OpenRouter, Mistral, Gemini y OpenAI)
- [x] T021 [P] [US2] Ayudas de `src/lib/components/accounts/{LoginForm,RegisterForm,ResetForm}.svelte`, `PUB/invitacion/`,
      `PUB/autorizar/[id]/`, `PUB/verificar/`, `PUB/email/confirmar/` en `src/lib/help/accounts.ts` (longitud de contraseña tomada de
      la validación real)
- [x] T022 [P] [US2] Ayudas de `src/lib/components/payments/{BillingFields,PurchaseStep}.svelte`,
      `src/lib/components/privacy/DeleteAccountForm.svelte` y `src/lib/components/legal/PendingAcceptancesBanner.svelte` en
      `src/lib/help/payments.ts` y `src/lib/help/account-actions.ts`
- [x] T023 [US2] Ayudas de `PANEL/{perfil,movimientos,consumo,facturas,sesiones}` (y los selectores de idioma y moneda de la 007) en
      `src/lib/help/panel.ts`; líneas visibles solo las del inventario
- [x] T024 [US2] Traducir `help_*` a todos los idiomas activos siguiendo `docs/i18n/glosario.md`; `pnpm verify:messages`
- [x] T025 [US2] Vaciar y borrar `PENDING` en `tests/architecture/field-help.test.ts`
- [x] T026 [US2] Ampliar `e2e/ayudas.spec.ts` (registro sin JavaScript, un idioma no español, 320 px con el texto más largo)
- [x] T027 [US2] Checkpoint del lote 3 (calidad de las traducciones: no verificada por nativos)

## Fase 4: Lote 4, tarjetas, cifras y columnas (US2; depende del lote 3)

- [x] T028 [US2] Tests en rojo y propiedad `help` (botón abajo a la derecha) en `src/lib/components/ui/{Card,BalanceHero,PackCard}.svelte`
- [x] T029 [US2] Ayuda de cada tarjeta de `PANEL/**` y de `BalanceCard.svelte` y `PackList.svelte`, en `src/lib/help/panel-cards.ts`,
      con sus traducciones; ampliar `tests/architecture/field-help.test.ts` para exigir `help` en toda tarjeta del panel
- [x] T030 [US2] Ayudas de las cifras y columnas listadas en el inventario (`StatCard` y `DataTable` admiten `help` en etiqueta o
      encabezado; en móvil, en las filas-tarjeta una sola vez), incluidas las de administración
- [x] T031 [US2] Actualizar `docs/ui/arquitectura-visual.md` y `.yaml` (requiere aprobación, T002), E2E y checkpoint del lote 4

## Fase 5: Lote 5, primeros pasos (US3, P3; independiente)

**Prueba independiente**: cuenta nueva → login de app → operación → compra, y cierre sin JavaScript.

- [x] T032 [P] [US3] Test y función pura en `FEAT/accounts/domain/onboarding.ts` (`data-model.md`): pasos `done`, `pending`,
      `unavailable` y `visible = no cerrada && algún paso distinto de 'done'`
- [x] T033 [US3] Columna `user.onboarding_dismissed_at` (`integer`, admite nulo) en `FEAT/accounts/schema.ts` y migración en
      `drizzle/`; test de migración; anotar en `docs/operaciones/migraciones.md`
- [x] T034 [US3] En `FEAT/accounts/onboarding.ts` e `index.ts`: estado (hay fila en `user_app_activity`; fecha de cierre) y cierre
      idempotente con evento `accounts.onboarding.dismissed`; anular en `erasure.ts` y añadir a la exportación; tests de integración
- [x] T035 [P] [US3] `hasUsage(userId)` (movimiento `usage`) en `FEAT/credits/` con test de integración
- [x] T036 [P] [US3] `hasCompletedPurchase(userId)` (estado `completed` o posterior reembolso) en `FEAT/payments/` con test de
      integración; reutilizar la consulta de disponibilidad de compra existente
- [x] T037 [US3] `src/lib/components/accounts/OnboardingCard.svelte` (estado con texto e icono, acción por paso, «Cerrar»), textos en
      todos los idiomas activos, `load` y acción `cerrarPrimerosPasos` en `PANEL/+page.server.ts`, bajo el saldo en
      `PANEL/+page.svelte`; descarga: enlace directo si hay una sola app con descarga, si no `/panel/apps`; sin enlace, texto
- [x] T038 [US3] Tests de la acción y del `load` (autorización, claves devueltas) y E2E `e2e/primeros-pasos.spec.ts`
- [x] T039 [US3] Actualizar `docs/ui/arquitectura-visual.md`/`.yaml` y checkpoint del lote 5

## Fase 6: Lote 6, foto de perfil (US4, P4; independiente)

**Antes de integrar**: el propietario publica la política de privacidad (`contracts/privacidad-borrador.md`).

- [ ] T040 [US4] Consultar Context7 y añadir `sharp` 0.35.6 exacto a `package.json`; comprobar instalación en Windows y `docker build`
      con `node:24.21.0-trixie-slim`, la antigüedad mínima de `pnpm` y `pnpm audit --prod` (hecho salvo `docker build`: Docker no estaba arrancado)
- [x] T041 [P] [US4] Tests y funciones puras `FEAT/accounts/domain/initials.ts` y `domain/crop.ts` (recorte ppm 0 a 1.000.000 →
      cuadrado en píxeles; sin recorte, central; fuera de la imagen, error)
- [x] T042 [US4] Tests de integración en rojo y `src/lib/server/adapters/image/{image-processor,sharp,fake}.ts`: firma JPEG, PNG o
      WebP antes de decodificar, máximo 24 Mpx, lado mínimo 64 px, `failOn: 'warning'`, orientar, recortar, 256 × 256 WebP, sin
      metadatos, primer fotograma; fixtures hostiles en `tests/fixtures/`; medir memoria y tiempo con el máximo de píxeles
- [x] T043 [US4] Tabla `profile_photos` (`user_id` PK y FK `on delete cascade`, `image` blob no nulo, `byte_size` `CHECK` 1 a 204800,
      `updated_at` no nulo) y columna `user.photo_removed_by_admin_at` (`integer`, admite nulo) en `FEAT/accounts/schema.ts`, migración, `docs/operaciones/migraciones.md`
- [x] T044 [US4] Test en rojo y `FEAT/accounts/photo.ts` + `photo-rate.cache.ts` (10 subidas por cuenta y hora): guardar, leer,
      quitar y retirar por el administrador (motivo obligatorio; borrado y `admin_audit` en la misma transacción, sin la imagen; sin
      foto no audita; fija `photo_removed_by_admin_at`, que la siguiente subida anula, igual que `erasure.ts`, y que se exporta), eventos en `events.ts`; borrado en `erasure.ts` (misma transacción) y exportación; `privacy` incluye
      `profilePhoto`
- [x] T045 [US4] `src/lib/schemas/accounts/photo.ts` (`z.file()` hasta 8 MB; los tres campos de recorte, todos o ninguno) y acciones
      `subirFoto` y `quitarFoto` en `PANEL/perfil/+page.server.ts`
- [x] T046 [US4] `PANEL/perfil/foto/+server.ts` y `ADMIN/usuarios/[userId]/foto/+server.ts` (cabeceras de
      `contracts/primeros-pasos-y-foto.md`) con tests HTTP de acceso ajeno en `tests/http/profile-photo.test.ts`
- [x] T047 [US4] `src/lib/components/ui/Avatar.svelte` (imagen o iniciales, texto alternativo) y tarjeta en `PANEL/perfil/+page.svelte`
      con aviso de recorte central en `<noscript>`, aviso de retirada por el
      administrador (sin motivo ni fecha; `load` en `PANEL/perfil/+page.server.ts`, con test de claves), ayudas y textos en todos los
      idiomas activos
- [x] T048 [US4] `src/lib/components/accounts/PhotoCropper.svelte` (research R6): círculo, arrastre, deslizador y flechas,
      `prefers-reduced-motion`, sin `style` en línea; test de componente y de teclado
- [x] T049 [US4] Avatar en `src/lib/components/layout/AccountMenu.svelte` (datos desde `src/routes/+layout.server.ts`) y en
      `ADMIN/usuarios/[userId]/+page.svelte`, con «Quitar foto» (acción `quitarFoto` en su `+page.server.ts`: guarda de `admin`,
      `previsualizar` y `confirmado=true` como las demás acciones de la ficha, funciona sin JavaScript, ayudas `admin_help_*`);
      textos en `messages/es.json`; tests de autorización, motivo y auditoría
- [x] T050 [US4] E2E `e2e/foto-perfil.spec.ts` (con y sin JavaScript, rechazo, retirada por el administrador, borrado de cuenta) y checkpoint del lote 6

## Fase final: cierre

- [x] T051 Actualizar `ARCHITECTURE.md` (tabla y columna de `accounts`, `$lib/help/`, `adapters/image/`), `CLAUDE.md` si cambia algún
      comando, y el estado del ADR 0017
- [ ] T052 `pnpm validate`, `pnpm test:e2e:cross-browser`, `pnpm test:trace` y capturas visuales solo en el contenedor de Playwright;
      recorrer `quickstart.md` e informar de cada comprobación de UX como comprobado, pendiente, no verificable o no aplica

## Decisiones posteriores (2026-12-26)

- [x] T053 Máximo de 24 Mpx en el servidor y sus textos (FP-FR-002)
- [x] T054 Reducción en el navegador de las imágenes de más de 24 Mpx, con pruebas de 48 Mpx con y sin JavaScript (FP-FR-013)

## Dependencias y paralelismo

- Lote 1 antes que 2, 3 y 4; el 4 después del 3. Los lotes 5 y 6 no dependen de nada más que de la Fase 0; si llegan antes del lote 1,
  sus ayudas (T037, T047) se hacen en los lotes 3 y 4.
- Las dos migraciones (T033, T043) se generan con `main` actualizado, nunca en paralelo.
- Paralelizables: T014 y T016 a T018; T021 y T022; T032, T035 y T036. `messages/*.json` es punto de choque: integrar de uno en uno.

## Estrategia

MVP: lote 1 (componente, prueba y Apps). Valor completo de la parte 1 con los lotes 1 a 4. Las partes 2 (lote 5) y 3 (lote 6) se
pueden adelantar si interesan antes.
