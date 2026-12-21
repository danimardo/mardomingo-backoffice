---
description: 'Lista de tareas de la funcionalidad 005: importación y exportación de aplicaciones mediante un fichero JSON'
---

# Tasks: Importación y exportación de aplicaciones mediante un fichero JSON

**Input**: `specs/005-importacion-apps/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/app-file-format.md`, `contracts/web-routes.md`, `quickstart.md`), `ARCHITECTURE.md`, constitución, `Historias.md` y ADR 0009.

**Tests**: obligatorios (constitución V). Cada tarea de código empieza por su prueba, que debe fallar antes de implementar.

**Organization**: por historia de usuario. Antes, una fase de base (ajustes, eventos, refactor transaccional y formato puro) que bloquea a todas.

## Format: `[ID] [P?] [Story] Descripción con ruta`

- **[P]**: paralelizable (ficheros distintos, sin depender de tareas incompletas).
- Historias: **US1** alta de una app nueva (P1), **US2** añadir operaciones a una app existente (P1), **US3** exportar (P2), **US4** documentación (P2), **US5** rechazo de ficheros inválidos (P2).
- Trazabilidad con `IM-FR-xx` de `spec.md`; en `Historias.md` pasan a `BE-FR-101` a `BE-FR-104` (T039).

## Reglas transversales

- **Sin commit sin autorización**; cada bloque verificado se comitea por separado, con `git status` previo y sin ficheros ajenos. No declarar terminado lo no ejecutado.
- El worktree `Z:\mardomingo-backoffice-005` no trae `node_modules`: T001 lo prepara. No ejecutar `check`, `lint` y tests a la vez.
- Importar solo `index.ts` de otras funcionalidades. `apps` **no importa `ai`**: la lista de modelos conocidos llega por parámetro desde la ruta (`research.md` D-05).
- **Nunca** se registra el contenido del fichero, nombres de operaciones ni textos libres (principio XI); T036 lo prueba.
- Dinero en enteros; el servidor ignora cualquier valor de dinero que no venga del formulario de confirmación (`contracts/web-routes.md`).
- Rutas web con form actions y sin JavaScript crítico; sin colores literales; componentes de `src/lib/components/{ui,layout}`; textos en Paraglide; enlaces con `resolve()`.
- La rama 004 (rediseño) cambia el aspecto de los componentes y `Historias.md`/`messages/es.json`. Aquí se usan los componentes actuales y, al fusionar, se resuelven los conflictos (`research.md` D-12).

---

## Phase 1: Setup

- [x] T001 Preparar el worktree: `pnpm install --frozen-lockfile` en `Z:\mardomingo-backoffice-005`; ejecutar en serie `pnpm check`, `pnpm lint:changed`, `pnpm verify:catalog` y `pnpm test:related src/lib/server/features/apps`; anotar tiempos y fallos previos en `research.md` (nueva sección «Línea base»).
- [x] T002 [P] T-UNIT Prueba primero y ajustes nuevos en `src/lib/server/features/apps/json-schemas.ts` (`SETTING_SCHEMAS`), `defaults.ts` (`DEFAULT_SETTINGS`) y el _seed_ de `settings`: `app_import_max_kb` (entero > 0, 256), `app_import_max_operations` (entero > 0, 50), `app_import_max_operation_cost_micro` (entero > 0, 250 000 000 µc = 250 créditos, decidido por el propietario el 2026-12-21) y `app_import_max_margin_ppm` (entero ≥ 1 000 000, 4 000 000, decidido el 2026-12-21); comprobar que aparecen en el panel de ajustes y en `Historias.md` §9 (T039). **Actualizar los tests que fijan las claves de §9** (`config.test.ts` «los valores por defecto cubren exactamente las claves de §9» y `json-schemas.test.ts` «define un esquema para las 53 claves de §9»): nuevo recuento y claves, y mantener sincronizados `SETTING_SCHEMAS`, `DEFAULT_SETTINGS`, el _seed_ y §9.
- [x] T003 [P] T-ARCH Eventos nuevos en `src/lib/server/features/apps/events.ts`: `apps.import.previewed`, `apps.import.rejected`, `apps.import.confirmed`, `apps.export.downloaded` con los campos de `data-model.md`; `tests/architecture/log-events.test.ts` debe seguir pasando y un test comprueba que ningún evento admite campos de contenido.
- [ ] T004b Pantalla para editar los cuatro ajustes `app_import_*` (hoy cada página del panel lista sus claves a mano y no hay una genérica): añadirlos a la página de `/admin/apps` o a una sección de ajustes con vista previa y motivo, siguiendo el patrón de `economia`/`protecciones`; con test. Decidir el sitio con el propietario si no es evidente.
- [x] T004 Refactor mecánico sin cambio de comportamiento (`research.md` D-02): en `src/lib/server/features/apps/service.ts`, extraer de `createApp` y de `createOperation` su núcleo de validación e inserción que recibe `tx` (p. ej. `insertAppWithin(tx, …)` y `insertOperationWithin(tx, …)`), y hacer que ambas funciones lo llamen dentro de su `immediateTransaction` y su auditoría actuales. Antes y después: `pnpm test:related src/lib/server/features/apps` en verde (`apps.int.test.ts`, `slug.int.test.ts`, `create-operation-reason.int.test.ts`, `operation-settings.int.test.ts`).

## Phase 2: Foundational — el formato (dominio puro, bloquea todas las historias)

- [x] T005 [P] T-UNIT Prueba primero de `src/lib/server/features/apps/domain/app-file/format.test.ts` y luego `format.ts`: `AppFile` con `strictObject` (`format_version: 1`, `app`, `sync_schema`, `operations`), reutilizando `ClientTypes`, `AllowedOrigins`, `AppLinks`, `SyncSchema`, `Capabilities`, `OperationLimits`, `FallbackModels`, `TranscriptionConfig`, `SpeechConfig` y `isValidSlug`; trata los modelos de `transcription_config` como propuestas (se extraen para validarlos y editarlos en la vista previa); rechaza campo desconocido (en cualquier nivel), clave de operación repetida, `mode: 'plantilla'` (mensaje `mode_unsupported`), versión distinta de 1 (indicando las admitidas), importes no enteros o negativos, `enforce_version` sin `min_app_version`, `kind = transcription` sin `transcription_config` y viceversa, ídem `speech`, y `chat` sin `max_output_tokens`. Acepta `$schema` opcional. Exportar `FORMAT_VERSION` y los códigos de error estables (`path` + `code`) para la vista previa.
- [x] T006 [P] T-UNIT Prueba primero y `domain/app-file/plan.test.ts` + `plan.ts`: función pura `planImport(file, current, limits, knownModels)` que devuelve `ImportPlan` (`data-model.md`): app nueva o existente con diferencias de identidad y de sincronización (informativas), cada operación como `add` o `exists` (con diferencias informativas), `issues` por operación (modelo desconocido, incluidos los de transcripción; tope o margen sobre el máximo; límites de entrada `max_text_chars` y `max_image_mb` por encima de los topes globales de `config.ts` (IM-FR-20); tope ausente; activa sin modelo) y `canConfirm`. Casos: app nueva, app existente con operaciones mixtas, nada que añadir, claves que ya existen con valores distintos (no se tocan), identidad distinta (solo aviso).
- [x] T007 [P] T-UNIT Prueba primero y `domain/app-file/json-schema.test.ts` + `json-schema.ts`: JSON Schema con `z.toJSONSchema(AppFile)`; el test fija la instantánea `docs/apps/app-file.schema.snapshot.json` (cambio de formato = cambio de instantánea revisado), comprueba `additionalProperties: false` en todos los objetos y que lo que el esquema rechaza también lo rechaza `AppFile`.
- [x] T008 [P] T-UNIT Prueba primero y `domain/app-file/export.test.ts` + `export.ts`: función pura `exportAppFile(app, operations)` → `AppFile` (sin `id`, fechas, estado de mantenimiento, ajustes ni sobrescrituras; `proposal` con modelo, respaldos, tope, margen y estimado vigentes; claves en orden estable). Propiedad: `AppFile.parse(exportAppFile(x))` siempre válido.
- [x] T009 Cobertura del 100 % en `domain/app-file/` (umbral de dominio de la constitución, principio V): `pnpm test:coverage` y revisar las ramas no cubiertas.

---

## Phase 3: User Story 1 — Dar de alta una app nueva importando su fichero (P1) 🎯 MVP

**Goal**: subir, ver la vista previa, ajustar el dinero y confirmar, con auditoría.

**Independent Test**: en una base vacía, importar el fichero de ejemplo, cambiar un tope, marcar una operación como activa, confirmar y ver la app y sus operaciones con esos valores y una entrada de auditoría.

- [x] T010 [US1] T-INT Prueba primero de `src/lib/server/features/apps/import-app.int.test.ts` (SQLite real): `importApp(deps, actorId, decision)` crea la app y sus operaciones en **una** transacción (`immediateTransaction`, sin `await`), con los valores de la decisión (no los del fichero), `active` según la casilla, una **única** entrada de auditoría (`apps.import`, `after = { slug, created, operations }`, `reason`), y el evento `apps.import.confirmed`. Fallos: motivo ausente o fuera de 1–500 (`requireReason`), operación activa sin modelo, tope > máximo, modelo fuera de `knownModels`: no se crea nada (todo o nada; se comprueba el recuento de filas).
- [x] T011 [US1] Implementar `src/lib/server/features/apps/import-app.ts` con `importApp` reutilizando los núcleos de T004 y `planImport` (T006): revalida todo desde cero (esquema, límites leídos de `settings`, modelos, estado actual); exportarlo y sus tipos desde `index.ts`.
- [x] T012 [P] [US1] Ayuda de composición en `src/lib/server/web/app-file.ts` (con sus tests; incluye `previewImportForm`/`confirmImport`, que son la lógica de las dos acciones, y `knownModelIdsOf` nuevo en `ai`): obtiene los límites (`app_import_*`) y `knownModels` (desde `ai` vía `modelPricesOf`/catálogo, **solo aquí**, nunca dentro de `apps`) y los pasa a `planImport`/`importApp`; si el catálogo está vacío, la vista previa informa «catálogo de modelos no disponible» y no acepta modelos a ciegas (`research.md` D-05).
- [x] T013 [US1] T-HTTP/T-INT Prueba primero de `src/routes/(web)/admin/apps/importar/importar.int.test.ts` (patrón de `admin-actions.int.test.ts`): solo administrador (`anónimo` → `/login`, otro rol → 403); `previsualizar` no escribe en la base (comparar recuentos), devuelve la vista previa o los errores; `confirmar` revalida y rechaza un campo oculto manipulado (valores de dinero fuera de límites, modelo desconocido, clave repetida), rechaza un POST con origen ajeno (comprobación de origen, IM-FR-18) y exige motivo de 1 a 500 caracteres (IM-FR-31).
- [x] T014 [US1] Implementar `src/routes/(web)/admin/apps/importar/+page.server.ts`: `load` (límites y versión del formato), acciones `previsualizar` (lee `fichero` o `texto`; comprueba `size` antes de leer; `JSON.parse` con captura de error) y `confirmar` (campos `documento`, `motivo`, `op.<clave>.*`); `303` a `/admin/apps/<slug>?aviso=saved&auditoria=<id>` al éxito; emitir `apps.import.previewed` y `apps.import.rejected` (con su `reason`) en cada vista previa o rechazo; patrón de `failureOf`, `adminOrThrow` y `savedRedirect` de `/admin/apps/+page.server.ts`.
- [x] T015 [US1] Textos en `messages/es.json` (Paraglide): título, ayudas, etiquetas de los formularios, encabezados de la vista previa («Se añadirá», «Ya existe, no se toca»), mensajes de error por código (`IMPORT_*` y los de `contracts/web-routes.md`), «Importar», «Motivo», avisos y estado vacío.
- [x] T016 [US1] Implementar `src/routes/(web)/admin/apps/importar/+page.svelte`: formulario de subida (`enctype="multipart/form-data"`, `<input type="file">` y área de texto alternativa), vista previa en tarjetas (app y operaciones) con una casilla «Activa», campos de modelo, respaldos, tope y margen editables por operación nueva (y los modelos principal y de respaldo de transcripción), campo oculto `documento`, `ErrorSummary` con rutas de campo, un único botón primario «Importar», y enlaces a la guía y al esquema; componentes de `ui/` y `layout/` existentes (`TextField`, `Textarea`, `Select`, `Checkbox`, `Banner`, `DataTable`/listas, `Button`, `ErrorSummary`); sin JavaScript crítico.
- [x] T017 [US1] Enlace de acceso desde `src/routes/(web)/admin/apps/+page.svelte` («Importar aplicación») sin tocar el resto de la pantalla.
- [x] T018 [US1] Checkpoint de US1: `pnpm verify:batch`; tests de T010, T013; E2E nuevo `e2e/apps-importar.spec.ts` (Chromium): flujo completo con la semilla de pruebas (subir, vista previa, editar tope, activar, confirmar, comprobar la ficha y la auditoría) y la variante **sin JavaScript**.

---

## Phase 4: User Story 2 — Añadir operaciones a una app existente (P1)

**Goal**: re-importar sin tocar nada de lo existente.

**Independent Test**: sobre `secretario` sembrada (11 operaciones), importar su fichero con `describe_prompt` y `describe_snippet`: solo esas dos se añaden y las 11 quedan idénticas.

- [x] T019 [US2] T-INT Prueba primero (en `import-app.int.test.ts`): sobre la app sembrada `secretario`, importar un fichero con las 11 existentes (valores distintos a propósito) más 2 nuevas → se crean 2; **comparar antes y después** todas las filas de `apps` y de las 11 operaciones, incluida `updated_at` (cero diferencias); la identidad y la sincronización de la app no cambian; la auditoría lista solo las 2 añadidas.
- [x] T020 [US2] T-INT Pruebas de concurrencia en `import-app.int.test.ts`: dos confirmaciones idénticas seguidas → la segunda informa `IMPORT_NOTHING_TO_ADD` y no duplica; una clave que aparece entre la previsualización y la confirmación se trata como «ya existe»; el índice único `app_operations_app_key_unique` es la red de seguridad (una violación se convierte en el mismo resultado, sin error 500).
- [x] T021 [US2] Completar `planImport`/`importApp` y la vista previa con el caso «nada que añadir» (aviso, sin botón) y las diferencias de identidad y de sincronización (solo informativas). La vista previa no es un componente aparte, así que sus estados se comprueban con las pruebas HTTP y el E2E de la pantalla y no con un test de componente.
- [ ] T022 [US2] Checkpoint de US2: `pnpm verify:batch`; E2E del caso `secretario` (añadir dos operaciones) y del reimporte (nada que añadir).

---

## Phase 5: User Story 3 — Exportar una app (P2)

**Goal**: descargar el JSON de una app y poder reimportarlo.

**Independent Test**: exportar `secretario` e importar el resultado en una base vacía.

- [ ] T023 [US3] T-INT Prueba primero y servicio `exportApp(deps, slug)` en `src/lib/server/features/apps/export-app.ts` (lee `apps` y `app_operations`, llama a `exportAppFile` de T008, emite `apps.export.downloaded`): `UNKNOWN_APP` si no existe; app sin operaciones → lista vacía válida; no incluye ids, fechas ni correos de personas.
- [ ] T024 [US3] T-HTTP Prueba primero e implementación de `src/routes/(web)/admin/apps/[slug=appSlug]/exportar/+server.ts`: solo administrador; `application/json; charset=utf-8`, `content-disposition: attachment; filename="<slug>.app.json"`, `cache-control: private, no-store`; `404` si no existe.
- [ ] T025 [US3] Botón «Exportar» en `src/routes/(web)/admin/apps/[slug=appSlug]/+page.svelte` (enlace GET, sin JavaScript) con su texto en Paraglide.
- [ ] T026 [US3] T-INT Ida y vuelta: para `secretario` sembrada y para apps de prueba (con operaciones `chat`, `transcription` y `speech`, activas e inactivas), `importApp(exportApp(x))` en una base vacía produce una app y unas operaciones equivalentes; el fichero exportado pasa `AppFile` y el JSON Schema.
- [ ] T027 [US3] Checkpoint de US3: `pnpm verify:batch`; `pnpm test:http` de la ruta de exportación.

---

## Phase 6: User Story 4 — Documentación para el agente de IA (P2)

**Goal**: guía y esquema descargables, coherentes con el importador.

**Independent Test**: dar solo la guía y el esquema a un agente y validar su fichero.

- [ ] T028 [P] [US4] Escribir `docs/apps/guia-fichero-aplicacion.md` (español, pensada para un agente): objetivo, estructura campo a campo, qué es obligatorio, qué decide el administrador (`proposal`), reglas de importes en enteros, limitación de la v1 (solo `mode: libre`), errores típicos y cómo corregirlos, **explicando que los importes van en µc (1 crédito = 1 000 000 µc) con equivalencias**, y **tres ejemplos completos** (app mínima, Secretario, app con voz y transcripción). Los ejemplos se extraen a ficheros para que un test los valide.
- [ ] T029 [P] [US4] Crear `docs/apps/ejemplos/secretario.app.json` **exportando la app sembrada** (T026) y completándola con `describe_prompt` y `describe_snippet` (chat libre, `temperature_milli` 300, `max_output_tokens` 80, `limits.max_text_chars` 4000, tope propuesto 500 000 µc); más los ejemplos de la guía en `docs/apps/ejemplos/`.
- [ ] T030 [US4] T-HTTP Prueba primero e implementación de `importar/guia/+server.ts` (importa el Markdown con `?raw`, `text/markdown; charset=utf-8`, `attachment`) e `importar/esquema/+server.ts` (genera con T007, `application/schema+json`, `attachment`); solo administrador; enlaces desde la pantalla de importación (T016) y versión del formato visible.
- [ ] T031 [US4] T-UNIT Coherencia (IM-FR-30): un test recorre todos los ficheros de `docs/apps/ejemplos/` y comprueba que pasan `AppFile`, el JSON Schema y `planImport`; que los identificadores de modelo de los ejemplos existen en el catálogo del _seed_ o son marcadores evidentes, y que la guía menciona cada campo de `AppFile` (lista derivada del esquema) para detectar campos sin documentar.
- [ ] T032 [US4] Checkpoint de US4: `pnpm verify:batch`; prueba manual con un agente que solo reciba la guía y el esquema (SC-005; anotar resultado: comprobado o pendiente).

---

## Phase 7: User Story 5 — Rechazar ficheros inválidos con mensajes claros (P2)

**Goal**: batería de rechazos sin escrituras y con ruta de campo.

**Independent Test**: subir cada fichero inválido y comprobar que no se crea nada y que el mensaje señala el campo.

- [ ] T033 [P] [US5] T-INT Batería (`src/routes/(web)/admin/apps/importar/rechazos.int.test.ts`): JSON roto, vacío, no objeto, campo desconocido (en `app`, en una operación y en `proposal`), clave repetida, `mode: plantilla`, versión 2, importes decimales o negativos, `slug` inválido, `enforce_version` sin versión mínima, `chat` sin `max_output_tokens`, modelo desconocido, tope y margen por encima del máximo, fichero por encima de `app_import_max_kb` (no se lee), más operaciones que `app_import_max_operations`, campos de ajustes o anuncios (se rechazan, no se ignoran). Cada caso: **cero escrituras** (recuento de `apps`, `app_operations` y auditoría) y mensaje con `path` y código estable.
- [ ] T034 [US5] Mapear cada código de rechazo a un mensaje comprensible en `messages/es.json` y mostrarlos con `ErrorSummary` en T016; test de componente de los mensajes.
- [ ] T035 [US5] E2E de rechazos (Chromium): tres casos representativos (JSON roto, modelo desconocido, tope excesivo) en la pantalla real, con axe en claro y oscuro.
- [ ] T036 [US5] T-INT Privacidad del registro: ejecutar importaciones válidas e inválidas capturando los eventos y comprobar que ninguno contiene texto del fichero, claves de operación ni nombres.
- [ ] T037 [US5] Checkpoint de US5: `pnpm verify:batch`, `pnpm test:e2e:a11y` de la nueva pantalla.

---

## Phase 8: Polish y cierre

- [ ] T038 [P] Revisar accesibilidad y UX de la pantalla de importación (UXEF FORMS/INT-004): foco inicial, orden de tabulación, resumen de errores enlazado, tabla de operaciones con etiquetas, claro y oscuro, 320 px y zoom 200 %; añadir `UX-xx` si procede.
- [ ] T039 `Historias.md`: añadir **BE-FR-101** (formato y documentación), **BE-FR-102** (importación con vista previa y aprobación del dinero), **BE-FR-103** (exportación) y **BE-FR-104** (auditoría y privacidad), con sus `CA` trazados a `IM-FR-xx` y a los tests; los cuatro ajustes en §9; subir la «Versión del documento» (2.25, o la siguiente si ya se fusionó la rama 004), decisión en §13 y copia literal a `F:\Apps\secretario2\docs\v4-backend-spec.md` con `cmp` (`.claude/rules/documentos.md`).
- [ ] T040 `ARCHITECTURE.md`: sin cambios de funcionalidades; si el test de arquitectura exige registrar algo (eventos, rutas), hacerlo y anotarlo. Comprobar `pnpm exec vitest run tests/architecture`.
- [ ] T041 `pnpm test:trace` (cada `CA` de BE-FR-101..104 con test) y corregir lo que falte.
- [ ] T042 `pnpm validate` completo (`check`, `lint`, `test:coverage`, `build`, `test:e2e`) en serie, anotando tiempos; resolver cada fallo sin rebajar umbrales; `pnpm test:e2e:cross-browser` para la pantalla nueva.
- [ ] T043 Crear `docs/operaciones/alta-de-apps.md` con el procedimiento de alta por fichero (cuándo usarlo, qué revisar en la vista previa, cómo exportar para ejemplo). No se toca `CLAUDE.md`.
- [ ] T044 Informe final al propietario: qué se hizo, qué no y qué queda verificado; comprobaciones de UX como comprobado / pendiente / no verificable / no aplica; las decisiones del propietario aplicadas (D-05, D-07) y la limitación de la v1 (sin modo plantilla); marcar `SC-001` y `SC-005` como «no verificable en automático» si no se miden a mano.

---

## Dependencias y orden

- Phase 1 → Phase 2 → historias. T004 (refactor) bloquea T010–T011 y T023.
- US1 y US2 son P1; US2 amplía el servicio y la pantalla de US1 (T019–T021 después de T011 y T016).
- US3 depende de T008 y T011 (la ida y vuelta usa `importApp`).
- US4 depende de T007 y de T026 (el ejemplo se obtiene exportando).
- US5 depende de T005, T006 y T014.
- Phase 8 al final. T039 se coordina con la rama 004 (versión y §13).

## Paralelismo

- Phase 1: T002 y T003 en paralelo; T004 aparte.
- Phase 2: T005, T006, T007 y T008 en paralelo (ficheros distintos).
- US4: T028 y T029 en paralelo.
- US5: T033 en paralelo con T034.

## Estrategia

- **MVP**: Phase 1 + 2 + US1 (alta de una app nueva) + US2 (añadir a una existente, que es el caso de Secretario).
- Entrega incremental por checkpoint; cada historia cierra con su comprobación y, con autorización, su commit.
- Los puntos D-05 (modelos) y D-07 (topes) quedaron decididos el 2026-12-21; cualquier valor de dinero nuevo que aparezca se pregunta, no se inventa.
