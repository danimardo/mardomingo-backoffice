---
description: 'Lista de tareas de la funcionalidad 002: LexVox como app cliente de IA con créditos'
---

# Tasks: LexVox como app cliente de IA con créditos

**Input**: `specs/002-lexvox-ia-creditos/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api-v1-delta.md`, `quickstart.md`), `ARCHITECTURE.md`, constitución v3.3.0, `Historias.md` y `docs/adr/0012` (Propuesto).

**Tests**: obligatorios (constitución V). Cada tarea de código empieza por su prueba, que debe fallar antes de implementar.

**Organization**: por historia de usuario y, dentro de cada una, por **fase de entrega** (`[F1]` configuración sin código, `[F2]` código de texto y visión, `[F3]` voz). **F3 está solo planificada: no se implementa hasta que el propietario lo autorice y aporte claves de prueba y catálogos de voces.** Modelo recomendado entre corchetes: `[Sonnet]` rutinario con patrón existente; `[Opus]` dinero, contrato, privacidad o decisión de diseño.

## Format: `[ID] [P?] [Fase] [Story] [Modelo] Descripción con ruta`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin depender de tareas incompletas).
- Historias: **US1** texto y visión con créditos (P1), **US2** reserva ajustada, errores y límites publicados (P1), **US3** voz (P2), **US4** privacidad y compatibilidad (P2).
- Etiquetas de prueba (`Historias.md` 15.28): `T-UNIT`, `T-INT`, `T-HTTP`, `T-ARCH`, `T-TEST`. Trazabilidad con `LV-FR-xx`.

## Reglas transversales

- Contrato primero: la primera tarea de cada fase de código actualiza `docs/api/api-v1.md` y `docs/api/openapi-v1.json` (constitución VI).
- Importar solo el `index.ts` de funcionalidades anteriores; los datos de funcionalidades posteriores llegan **por parámetro** (plan, «Architecture Check»).
- Sin commit sin autorización; cada bloque verificado se comitea por separado. No se declara terminado lo no ejecutado.
- **Decisión D-02 (cerrada el 2026-12-20)**: rechazo de contenido = `PROVIDER_ERROR` con `details.retryable:false`; `CONTENT_REJECTION_MODE = 'retryable-false'` y `CONTENT_REJECTED` queda registrado sin usar.

---

## Phase 1: Setup

- [x] T001 [F1] [Sonnet] Crear el borrador del procedimiento `docs/operaciones/lexvox-configuracion.md` (esqueleto: app, 15 operaciones, límites, tiempos, bienvenida, comprobaciones de `quickstart.md` fase 1) y enlazarlo desde `docs/operaciones/` y `CLAUDE.md` solo si hay índice existente. **Hecho: `docs/operaciones/lexvox-configuracion.md` y enlace en `CLAUDE.md`.**
- [x] T002 [P] [F1] [Sonnet] Crear el esqueleto `docs/operaciones/privacidad-ia.md` con la tabla «punto de verificación / evidencia / cumple, no cumple o no verificado» (proxy de Coolify, OpenObserve, Litestream, OpenRouter, modelos de respaldo, Gemini, OpenAI) con todo en «no verificado». **Hecho: `docs/operaciones/privacidad-ia.md` con la tabla (la mayoría «no verificado»).**
- [x] T003 [P] [F1] [Sonnet] Anotar en `Historias.md` (solo la lista de requisitos nuevos, sin tocar el resto) los `BE-FR` correspondientes a LV-FR-01..19 a partir de `BE-FR-88`, con sus `CA`; subir la «Versión del documento» (2.20 → 2.21), añadir la decisión en la sección 13 y copiarlo literalmente a `F:\Apps\secretario2\docs\v4-backend-spec.md` comprobando con `cmp` (regla de `.claude/rules/documentos.md`). _Se hace al final de F2 si el propietario prefiere un solo cambio de versión; aquí solo se prepara el texto._ **Hecho 2026-12-20: sección 5.16 con BE-FR-88 a 97 (con CA y trazados a LV-FR-01..19), fila en la trazabilidad de 15, decisión en la sección 13 y versión 2.21; copiado a `F:\Apps\secretario2\docs\v4-backend-spec.md` y `cmp` idéntico.**

## Phase 2: Foundational (bloquea todas las historias)

- [ ] T004 [F1] [Opus] T-INT Prueba de integración **primero** con `welcome_credits = 0` en `src/lib/server/features/credits/welcome-zero.int.test.ts`: verificación de cuenta nueva no crea bolsa vacía ni movimiento de 0, el saldo es 0, `welcomeOf` devuelve «sin bolsa» y `GET /me` responde con saldo 0. Si falla, ajustar `credits.grantWelcome`/`applyWelcome` para que con importe 0 no se cree bolsa (LV-FR-03, research D-10).
- [ ] T005 [F1] [Sonnet] T-INT Prueba de que una cuenta con compra real conserva su saldo y que `secretario` sigue iniciando sesión con `welcome_credits = 0` en `src/lib/server/features/credits/welcome-zero.int.test.ts` (compatibilidad, SC-008).
- [x] T006 [F1] [Sonnet] T-INT Prueba de que una cuenta existente inicia sesión desde `lexvox` con el mismo saldo (saldo único, sesión ligada a la app) en `src/lib/server/features/accounts/` (un `*.int.test.ts` nuevo o el existente de login por app). **Hecho en `accounts/lexvox-login.int.test.ts` con la app creada por `tests/builders/lexvox.ts`.**

**Checkpoint F0**: T004–T006 en verde (o el fallo corregido) antes de tocar configuración.

---

## Phase 3: User Story 1 — LexVox usa texto y visión con créditos (P1)

**Objetivo**: la app `lexvox` existe con sus 15 operaciones y una persona puede traducir, extraer glosario, describir imágenes, escribir guion y maquetar con créditos.

**Prueba independiente**: con una cuenta con saldo, `translate_balanced` devuelve texto y `chargedMicro > 0`; `vision_*` con una imagen JPEG devuelve descripción; una clave inexistente devuelve `VALIDATION_ERROR` sobre `operation`.

### Fase 1 — configuración sin código

- [x] T007 [P] [US1] [F1] [Sonnet] T-INT Semilla de pruebas de la app `lexvox` (15 operaciones de chat libre con temperaturas 200/700 µ, capacidad de imagen solo en `vision_*`, límites y tiempos del plan) en `src/lib/server/features/apps/seed.ts` y su prueba `seed.int.test.ts`; sin tocar la semilla de producción. Constraints verbatim de `data-model.md`: `slug` `^[a-z][a-z0-9_-]*$`; `timeoutMs` ≥ 180 000; `max_text_chars` ≥ 100 000; `max_image_mb` ≥ 2; `ai_requests_per_minute` ≥ 120. **Hecho como builder de pruebas (`tests/builders/lexvox.ts`), no como semilla de producción: la app la crea el administrador (decisión de la directiva).**
- [x] T008 [US1] [F1] [Sonnet] T-INT Pruebas de la semilla de T007: las 15 claves existen, son `kind='chat'` en modo libre, ninguna tiene plantilla, `vision_*` admite imagen y el resto no, y `GET /app/status` con `X-App-Id: lexvox` devuelve las 15 con `timeoutMs` en `tests/http/lexvox-status.test.ts`. **Hecho en `api/app-status.int.test.ts` (15 claves, chat libre, sin plantilla, imagen solo en visión, tiempo ≥ 180 s). No hay test HTTP con `X-App-Id: lexvox`: el build HTTP solo siembra `secretario`.**
- [x] T009 [US1] [F1] [Sonnet] Completar `docs/operaciones/lexvox-configuracion.md` con los pasos exactos del panel de administración (crear app sin `allowed_origins`, `enforce_version` desactivado, crear las 15 operaciones, ajustes por app, `welcome_credits = 0`) y la lista de valores; cada paso con su comprobación (`quickstart.md` fase 1). **Hecho: pasos del panel en `lexvox-configuracion.md`; modelos propuestos sin aprobar.**
- [ ] T010 [US1] [F1] [Opus] T-TEST Ejecutar el procedimiento de T009 contra una instancia local con simuladores y anotar el resultado («comprobado» o «no verificado» y por qué) en el propio documento; no se configura producción (ADR 0011). **NO hecho: los pasos del panel no se han recorrido a mano; ver `lexvox-configuracion.md` §6.**

### Textos y borradores legales (bienvenida a 0)

- [ ] T011 [P] [US1] [F1] [Sonnet] Localizar y listar en `docs/operaciones/lexvox-configuracion.md` (sección «Textos afectados») cada texto que promete saldo de bienvenida: `messages/es.json`, `src/routes/(web)/panel/bienvenida/`, `panel/+page.svelte`, `verificar/+page.server.ts`, portada y precios, `Historias.md` y `docs/legal/borradores/{privacidad,renuncia-desistimiento,terminos,uso-aceptable}.md`.
- [ ] T012 [US1] [F1] [Sonnet] T-TEST Ajustar los textos de la web en `messages/es.json` y las páginas citadas en T011 para que, sin bolsa de bienvenida, no prometan créditos gratuitos; prueba de componente o `test:http` que verifique la ausencia de «créditos gratuitos de bienvenida» con `welcome_credits = 0`. Sin componentes nuevos ni estilos.
- [ ] T013 [US1] [F1] [Opus] Preparar el **diff de los borradores legales** (`docs/legal/borradores/*.md`) quitando el regalo de bienvenida y dejarlo en un commit aparte `docs(legal): …` **sin publicar ni versionar el documento legal**; el propietario lo aprueba antes de cualquier publicación (decisión del 2026-12-19).
- [ ] T014 [US1] [F1] [Sonnet] Anotar la bienvenida a 0 como decisión en `Historias.md` (sección 13) y actualizar las referencias a «saldo de bienvenida» (texto, no requisitos) siguiendo T003.

**Checkpoint F1**: `pnpm test` (afectados), `pnpm test:http`, `pnpm check`, `pnpm lint:changed` verdes; `quickstart.md` fase 1 hecho en local.

### Fase 2 — contrato y visión

- [x] T015 [US1] [F2] [Opus] Contrato primero: aplicar `contracts/api-v1-delta.md` §1, §2 y §3 (estado público: `schemaVersion`, `operations`, `pricing`, `limits`) en `docs/api/api-v1.md` y regenerar `docs/api/openapi-v1.json` (`maxOutputTokens`, `usage`, `details` de `INSUFFICIENT_BALANCE` y `PAYLOAD_TOO_LARGE`, `Retry-After`), con los ejemplos de error de cada código; el test de contrato actual debe pasar. **Hecho: `contracts/api-v1.md` §9 y `docs/api/` regenerados con `pnpm docs:api`.**
- [x] T016 [US1] [F2] [Sonnet] T-INT Prueba de visión: `vision_balanced` con una imagen JPEG ≤ 2 MB devuelve descripción y cobra, y una imagen mayor que `max_image_mb` se rechaza con 413, en `src/lib/server/features/ai/image-chat.int.test.ts` (reutiliza el simulador de OpenRouter con imagen si existe; si no, ampliar `adapters/openrouter/fake.ts`). **Hecho en `ai/image-chat.int.test.ts` con `improve` como operación de visión (JPEG 1,5 MB aceptado; 2,5 MB con límite 2 → 413 `maxMb`).**

---

## Phase 4: User Story 2 — Reserva ajustada, errores accionables y límites publicados (P1)

**Objetivo**: 16 peticiones simultáneas con saldo suficiente no fallan por reserva; cada rechazo se puede interpretar sin más llamadas; el estado público trae límites, tiempos, costes y precios.

**Prueba independiente**: con 5 créditos y 16 peticiones de `translate_eco` con `maxOutputTokens: 2500` ninguna devuelve saldo insuficiente mientras el cobro acumulado quepa (`quickstart.md` fase 2).

### Tope de salida (LV-FR-05, LV-FR-13)

- [x] T017 [P] [US2] [F2] [Opus] T-UNIT Función pura `effectiveOutputCap({ requested, operationCap })` en `src/lib/server/features/ai/domain/output-cap.ts` y `output-cap.test.ts`: sin valor → el de la operación; valor ≤ operación → ese valor; valor > operación → `{ ok:false, field:'maxOutputTokens' }`; enteros ≥ 1. **Hecho (`domain/output-cap.ts`).**
- [x] T018 [US2] [F2] [Opus] Añadir `maxOutputTokens` opcional (`z.number().int().min(1)`) a `ChatRequestBody` en `src/lib/server/features/ai/contract.ts` y usar `effectiveOutputCap` en `ai/service.ts` para la reserva (`estimateChatMicroUsd`) y para `maxTokens` del proveedor; prueba `T-INT` en `chat.int.test.ts`: una petición con tope menor reserva menos que sin tope y un valor por encima del de la operación da 400 `field: maxOutputTokens`. **Hecho.**
- [x] T019 [US2] [F2] [Opus] T-INT Prueba de carga lógica en `src/lib/server/features/ai/concurrency.int.test.ts`: 16 reservas simultáneas con saldo de 5 créditos y tope 2 500 no devuelven `INSUFFICIENT_BALANCE` mientras el cobro acumulado quepa; y el cobro real de cada una no supera su reserva (LV-FR-13, Q-05). **Hecho: `ai/concurrency.int.test.ts`.**
- [x] T020 [P] [US2] [F2] [Sonnet] T-UNIT Publicar por operación `supportsMaxOutputTokens` (`true` solo en `chat`) como parte de la forma del estado público en `src/lib/server/features/apps/presenters.ts` y su prueba. **Hecho dentro de T033 (`supportsMaxOutputTokens` solo en chat).**

### Saldo y errores (LV-FR-06, LV-FR-08, LV-FR-10)

- [x] T021 [P] [US2] [F2] [Opus] T-UNIT Función pura `balanceReasonOf({ reason, totalMicro, availableMicro, requiredMicro, debtMicro })` en `src/lib/server/features/credits/domain/balance-reason.ts` y su prueba: `debt_open` → `debt`; `totalMicro ≥ requiredMicro` pero `availableMicro < requiredMicro` → `reserve`; resto → `balance`. **Hecho (`credits/domain/balance-reason.ts`).**
- [x] T022 [US2] [F2] [Opus] T-INT Ampliar el resultado de `credits.reserve` con `totalMicro`, `reservedMicro` y `debtMicro` (sin cambiar quién escribe el saldo) en `src/lib/server/features/credits/service.ts` y exportar `balanceReasonOf` por `credits/index.ts`; prueba `credits.int.test.ts` con los tres motivos. **Hecho.**
- [x] T023 [US2] [F2] [Opus] T-INT En `ai/service.ts` componer `details` de `INSUFFICIENT_BALANCE` con `requiredMicro`, `availableMicro`, `totalMicro`, `reservedMicro`, `debtMicro` y `reason`; mantener los dos campos anteriores; prueba `chat.int.test.ts` por cada motivo y `test:http` para la forma. **Hecho (`ai/balance-details.ts`).**
- [x] T024 [P] [US2] [F2] [Sonnet] T-UNIT `details.maxChars`/`details.maxMb` en el `413`: `domain/chat-input.ts` devuelve el valor efectivo y `ai/service.ts` lo incluye; pruebas en `chat-input.test.ts` y `chat.int.test.ts`. **Hecho.**
- [x] T025 [P] [US2] [F2] [Sonnet] T-UNIT `Retry-After` por defecto en `src/lib/server/api/errors.ts`: `REQUEST_IN_PROGRESS` 2 s; `MAINTENANCE`, `SERVICE_LIMITED`, `APP_DISABLED` 300 s (en mantenimiento con fin previsto, el menor entre el resto y 300); añadir `details.retryAfterSeconds`; prueba en `api.test.ts` y `tests/http/` (research D-06). **Hecho (`api/errors.ts`).**

### Contenido rechazado (LV-FR-07) — decisión D-02 parametrizada

- [x] T026 [US2] [F2] [Sonnet] Añadir a `src/lib/server/shared/errors.ts` los códigos `CONTENT_REJECTED: 422` y `VOICE_UNAVAILABLE: 422` (solo registrados, sin usar todavía), sus mensajes en `src/lib/server/api/error-messages.ts` sin nombrar proveedor ni modelo y el ejemplo en `docs/api/`; prueba de que el test de códigos de `Historias.md` 7.2 y el OpenAPI siguen coherentes. **Hecho.**
- [x] T027 [US2] [F2] [Opus] T-INT Implementar el rechazo de contenido en `ai/service.ts` (`settleFlagged`) según `CONTENT_REJECTION_MODE` en `src/lib/server/features/ai/domain/content-rejection.ts`: `'retryable-false'` → `PROVIDER_ERROR` con `details.retryable: false`; `'new-code'` → `CONTENT_REJECTED`. En ambos: sin cobro, sin nombrar proveedor, operación `flagged`; pruebas `chat.int.test.ts` y `privacy.int.test.ts` de los dos modos y de que un proveedor caído sigue siendo `PROVIDER_ERROR` con `retryable` ausente o `true`. **Hecho con `CONTENT_REJECTION_MODE = 'retryable-false'`.**
- [x] T028 [US2] [F2] [Opus] **Decisión D-02**: si el propietario confirma `'new-code'`, cambiar la constante a `'new-code'`, enmendar `BE-FR-82` y sus `CA` en `Historias.md` (T003) y actualizar `docs/api/`; si no, dejar `'retryable-false'` y anotarlo. Tarea de decisión: no implementar sin respuesta. **Cerrada el 2026-12-20: el propietario confirma `'retryable-false'`; no hay enmienda de BE-FR-82 ni cambio de contrato. Nada que hacer.**

### Consumo (LV-FR-09)

- [x] T029 [P] [US2] [F2] [Sonnet] T-INT Añadir `usage: { inputTokens, outputTokens }` opcional a `ChatResponseBody` en `ai/contract.ts` y rellenarlo en `ai/service.ts` desde el resultado del proveedor (se omite si no informa de los tokens de entrada); prueba en `chat.int.test.ts` y comprobación de que no aparece el modelo. **Hecho.**

### Estado público y tarifa (LV-FR-11, LV-FR-12)

- [x] T030 [US2] [F2] [Opus] T-UNIT Función pura `publishedTariffOf` en `src/lib/server/features/pricing/domain/tariff.ts` y `tariff.test.ts`: precio por millón de tokens de entrada y de salida del modelo más caro entre principal y respaldos × margen (global → app → operación), a micro-créditos con tipo de cambio, redondeo **al alza**; `version` = hash corto estable de la tabla; test de propiedad: para cualquier consumo real `chargeFor(...).chargeMicro ≤ tarifa × consumo + 1`. **Hecho. No hay `minChargeMicro` (no existe como regla de cobro): se publica `roundingMicro`, el redondeo máximo de un cobro.**
- [x] T031 [US2] [F2] [Opus] T-INT Exportar `publishedTariffOf` por `pricing/index.ts` y prueba de integración que compara la tarifa con `chargeFor` para varios modelos, márgenes (global, de app y de operación) y consumos; si una operación no tiene precio de modelo, se omite del bloque `pricing`, se registra una alerta y no se inventa precio. **Hecho: `publishedPricingOf` en `pricing/index.ts`, probado en `api/app-status.int.test.ts` (la propiedad de cobro ≤ tarifa está en `tariff.test.ts`).**
- [x] T032 [P] [US2] [F2] [Sonnet] T-INT En `ai/index.ts` exponer `modelPricesOf(modelIds)` (precio por token de entrada y salida) para que la ruta lo pase a `pricing`; prueba en `models-watch.int.test.ts` o nueva. **Hecho (`ai/model-prices.ts`).**
- [x] T033 [US2] [F2] [Opus] T-INT Ampliar `appStatusOf` en `src/lib/server/features/apps/service.ts` con `schemaVersion: 1`, `limits` (`requestsPerMinute`, `maxConcurrent: null`, `maxTextChars`, `maxImageMb`, además de `maxAudioSeconds`) y por operación `kind`, `supportsImageInput`, `supportsMaxOutputTokens`, `maxOutputTokens` y `maxCostMicro`; sin importar `pricing` ni `ai` (posteriores). Prueba que todos los campos anteriores siguen presentes y con el mismo tipo. **Hecho (`apps/service.ts`).**
- [x] T034 [US2] [F2] [Opus] T-HTTP Componer en la ruta `src/routes/api/v1/app/status/+server.ts` el bloque `pricing` (`apps` → operaciones y modelos; `ai.modelPricesOf`; `pricing.publishedTariffOf`) y actualizar `AppStatusSchema` en `src/lib/server/api/openapi.ts`; prueba `tests/http/` anónima con `X-App-Id: lexvox` y comprobación de que no aparecen modelo ni proveedor. **Hecho: composición en `api/app-status.ts`; `tests/http/status-compat.test.ts` y `api-app-status.test.ts` contra el build.**
- [x] T035 [US2] [F2] [Sonnet] T-ARCH Ejecutar el test de arquitectura (`tests/architecture/`) y confirmar que la ruta no importa `db/` ni `adapters/` y que `apps` no importa `pricing` ni `ai`. **Hecho: `tests/architecture` 21/21; la composición vive en `api/`, sin aristas nuevas entre funcionalidades.**

**Checkpoint F2**: `pnpm check` → `pnpm lint:changed` → `pnpm test` (afectados y dominio) → `pnpm test:http` → `pnpm test:trace` → arquitectura; después `pnpm verify:batch`. Todo verde antes de cerrar la historia 1 y la 2.

---

## Phase 5: User Story 3 — Voz del podcast con créditos (P2) — SOLO PLANIFICADA, NO IMPLEMENTAR SIN AUTORIZACIÓN

**Objetivo**: `POST /ai/speech` con dos proveedores, voces propias y las mismas garantías de cobro.

**Prueba independiente** (`quickstart.md` fase 3): con simuladores, dos turnos y dos voces devuelven PCM 24 kHz plausible; audio vacío o silencioso → `PROVIDER_ERROR` sin cobro; voz retirada → `VOICE_UNAVAILABLE`.

**Precondiciones del propietario**: autorizar la fase 3; aportar los catálogos (30 + 9 voces) y claves de prueba; aprobar el ADR 0012.

- [x] T036 [US3] [F3] [Opus] Aprobar el ADR 0012 (Propuesto → Aceptado en un ADR nuevo si cambia algo; no se edita uno aceptado) y registrar la decisión en `docs/adr/README.md`. _Hecho 2026-12-20: el propietario aprobó el ADR 0012 tal cual; estado «Aceptado» (`docs/adr/README.md` actualizado)._
- [x] T037 [US3] [F3] [Opus] Contrato primero: aplicar `contracts/api-v1-delta.md` §4 en `docs/api/api-v1.md` y `openapi-v1.json` (`/ai/speech`, tipo `speech`, capacidades y voces en `/app/status`, códigos `VOICE_UNAVAILABLE`). **Hecho (rama de voz): `docs/api/api-v1.md` §10, `openapi-v1.json` regenerado desde el código, `VOICE_UNAVAILABLE` en la tabla de errores; el contrato en Markdown se copia desde `specs/001-…/contracts/api-v1.md`, también actualizado.**
- [x] T038 [US3] [F3] [Opus] T-INT Migración `drizzle/00NN_speech_kind` que amplía `app_operations_kind_enum` a `chat|transcription|image|speech` recreando la tabla (y sus dos restricciones dependientes de `kind`) en `src/lib/server/features/apps/schema.ts` y `drizzle/`; documentar orden de despliegue, consulta previa y vuelta atrás en `docs/operaciones/migraciones.md`; prueba de migración en `schema.int.test.ts`. **Hecho: migración `0021_voz_speech.sql` (kind `speech`, `speech_config` con su CHECK, providers `gemini`/`openai`, `ai_operations.characters`); `migrateDatabase` aplica con claves foráneas desactivadas y `foreign_key_check`; `docs/operaciones/migraciones.md`; prueba en `db/migrations.int.test.ts` con filas hijas. No ensayado en staging.**
- [x] T039 [P] [US3] [F3] [Sonnet] T-UNIT Esquema Zod de capacidades de voz (`maxSpeakers ∈ {1,2}`, `maxTurnsPerRequest ≥ 1`, `maxCharsPerRequest ≥ 1`, `sampleRate = 24000`, `languages` no vacío) en `src/lib/server/features/apps/json-schemas.ts` y su prueba. **Hecho (`SpeechConfig` en `apps/json-schemas.ts`, prueba en `apps/speech-operation.int.test.ts`); además el formulario de alta de operaciones del panel admite el tipo «Voz» con su configuración JSON.**
- [x] T040 [P] [US3] [F3] [Opus] T-UNIT `domain/speech-input.ts` y prueba: `turns` 1..`maxTurnsPerRequest`, `speaker ∈ {A,B}`, texto no vacío, suma de caracteres ≤ `maxCharsPerRequest`, hablantes ≤ `maxSpeakers`, una voz por hablante presente, `speed` solo si `supportsSpeed` (0,5–2,0), idioma dentro de `languages`. **Hecho (`domain/speech-input.ts` y `domain/speech-cost.ts`).**
- [x] T041 [P] [US3] [F3] [Sonnet] T-UNIT Catálogo `src/lib/server/features/ai/domain/voices.ts` (`id` propio `v01…`, nombre, descripción, `providerVoice` por proveedor, `retired`) y prueba de que los `id` son únicos e inmutables y de que `providerVoice` nunca se serializa. **Hecho (`domain/voices.ts`, 39 voces; catálogo pendiente de confirmar con LexVox).**
- [x] T042 [P] [US3] [F3] [Opus] T-UNIT `domain/audio-check.ts` y prueba: rechaza audio vacío, duración fuera de `caracteres/40 … caracteres/3 + 3` s y silencio (energía RMS bajo un umbral); acepta PCM 16 bits mono 24 kHz válido. **Hecho (`domain/audio-check.ts`).**
- [x] T043 [US3] [F3] [Opus] Puerto `SpeechSynthesizer` y adaptadores `src/lib/server/adapters/gemini-tts/` y `openai-tts/` con `fake.ts` cada uno (audio PCM de duración plausible, forzado de errores por clave de operación); sin SDK nuevo salvo justificación en el plan; pruebas del fake y de la conversión con `ffmpeg`. **Hecho con una desviación: sin conversión con ffmpeg (ambos proveedores entregan PCM 24 kHz s16le mono; otro formato es `invalid`), y un solo simulador compartido (`adapters/speech/fake.ts`) con marcadores `[[fail:…]]` en el primer turno. Los adaptadores reales NO están verificados con los proveedores.**
- [x] T044 [US3] [F3] [Opus] T-INT `ai/speech.ts` y `POST /api/v1/ai/speech` (`src/routes/api/v1/ai/speech/+server.ts`): reutilizar idempotencia, frecuencia, reserva por caracteres reales, liquidación y «si falla no se cobra»; precio por 1 000 caracteres con los ajustes `tts_*_price_per_1k_chars_usd` (nuevos globales en `apps/defaults.ts` y `json-schemas.ts`); pruebas `speech.int.test.ts`: éxito, audio inválido sin cobro, voz retirada, límites, idempotencia tras corte, cancelación. **Hecho (`ai/speech.ts`, ruta, 17 pruebas de integración y 7 HTTP). Un reintento como máximo ante fallo transitorio; la síntesis ocupa una ranura de concurrencia (la de la transcripción).**
- [x] T045 [US3] [F3] [Opus] T-HTTP Publicar en `/app/status` las capacidades y voces de cada operación `speech_*` (sin el identificador del proveedor) y la tarifa `perThousandCharsMicro`; prueba anónima y compatibilidad de campos. **Hecho (`api/app-status.ts`; `app-status-speech.int.test.ts` y `tests/http/status-compat.test.ts`).**
- [x] T046 [US3] [F3] [Sonnet] T-INT Semilla de pruebas de las 3 operaciones `speech_*` y simuladores de visión y voz en `apps/seed.ts` y `pnpm perf:seed`; cuentas con saldos 0, bajo y normal; forzar `INSUFFICIENT_BALANCE`, `RATE_LIMITED`, `PROVIDER_ERROR`, `CONTENT_REJECTED`, `PROVIDER_TIMEOUT` y `MAINTENANCE` por clave de operación o cabecera exclusiva de `APP_ENV=test` (LV-FR-18). **Hecho en `tests/builders/lexvox.ts` (`seedLexvoxSpeech`) y `tests/builders/speech.ts`; no se tocó `apps/seed.ts` (la semilla de producción no crea operaciones, ADR 0011) ni `perf:seed`.**
- [x] T047 [US3] [F3] [Sonnet] Fichero de ejemplos de respuesta de cada código de error con sus `details` en `docs/api/ejemplos-errores.json` y validarlo contra el OpenAPI en un test. **Hecho: `docs/api/ejemplos-errores.json` generado por `pnpm docs:api` desde `src/lib/server/api/error-examples.ts` con el formateador real y validado contra `ApiError`.**
- [x] T048 [US3] [F3] [Opus] Comprobar los tiempos del proxy y el tamaño de respuesta (≈ 11,5 MB) con una petición de voz larga en local y documentar el límite real en `docs/operaciones/lexvox-configuracion.md`; el proxy de Coolify queda «no verificado» hasta probarlo en producción cerrada. **Hecho en local, con el simulador y sin red: 2.500 caracteres ≈ 167 s ≈ 10,7 MB de JSON (`docs/operaciones/lexvox-configuracion.md` 7.3). Proxy de Coolify y tiempos con el proveedor real: NO verificados.**

**Checkpoint F3**: igual que F2 más migración probada en el contenedor de pruebas.

---

## Phase 6: User Story 4 — Privacidad y compatibilidad de contrato (P2)

**Objetivo**: ningún contenido queda en registros; los proveedores no retienen ni entrenan; el estado público no rompe a los clientes.

**Prueba independiente**: batería de peticiones de cada tipo sin contenido en logs, métricas ni panel; test de compatibilidad de campos.

- [x] T049 [P] [US4] [F2] [Opus] T-INT Ampliar `src/lib/server/features/ai/privacy.int.test.ts` para chat con visión (imagen) y para el rechazo de contenido: ni el texto ni la imagen aparecen en logs, en `ai_operations` ni en el panel de administración (LV-FR-19). **Hecho (`ai/privacy.int.test.ts`, texto e imagen, completada y moderada).**
- [x] T050 [P] [US4] [F3] [Opus] T-INT Idem para `/ai/speech`: ni el texto ni el audio quedan registrados. **Hecho (`ai/privacy.int.test.ts`).**
- [x] T051 [P] [US4] [F2] [Opus] T-TEST Prueba de contrato `tests/http/status-compat.test.ts`: todos los campos de `/app/status` previos a la spec siguen presentes con el mismo tipo; los nuevos son opcionales. **Hecho (`tests/http/status-compat.test.ts`).**
- [ ] T052 [US4] [F2] [Opus] Verificación documentada en `docs/operaciones/privacidad-ia.md`: configuración de registros del proxy de Coolify/Traefik, OpenObserve y Litestream (qué se guarda, durante cuánto); marcar «cumple», «no cumple» o «no verificado» con evidencia; sin acceder a secretos ni mostrarlos. **NO verificado: requiere acceso al proxy, a OpenObserve y a Litestream; consta en `privacidad-ia.md`.**
- [ ] T053 [US4] [F2] [Opus] Verificación de proveedores: `data_collection: 'deny'` y modelos de respaldo de las operaciones de `lexvox` (comprobar en el adaptador y en la configuración); condiciones de pago de Gemini y OpenAI (no entrenamiento, retención) leídas de su documentación oficial con fecha; resultado en `docs/operaciones/privacidad-ia.md`. Un «no cumple» bloquea el lanzamiento y se informa al propietario. **NO verificado del todo: `data_collection: 'deny'` está en el adaptador; las condiciones de Gemini y OpenAI no se han consultado.**
- [x] T054 [US4] [F2] [Sonnet] Registrar en `docs/operaciones/privacidad-ia.md` las preguntas del propietario pendientes (Q-07 responsable y encargado, Q-09 retención de IP) sin responderlas. **Hecho: Q-07, Q-08 y Q-09 en `privacidad-ia.md`, sin responder.**

---

## Phase 7: Polish y cierre

- [x] T055 [F2] [Sonnet] Actualizar `docs/guia-agente-pruebas-api.md` con los campos y errores nuevos de F2 (y de F3 cuando se implemente). **Hecho para F2; F3 pendiente.**
- [ ] T056 [F2] [Opus] Checkpoint de F2: `pnpm check`, `pnpm lint`, `pnpm test:coverage`, `pnpm build`, `pnpm test:http`, `pnpm test:trace`, tiempos anotados; `quickstart.md` fases 1 y 2 ejecutadas y resultado («comprobado»/«no verificado») en este fichero; sin rebajar umbrales.
- [x] T058 [US3] [F3] [Sonnet] Crear `scripts/verify-speech-providers.mjs`: lee `GEMINI_API_KEY` y `OPENAI_API_KEY` del `.env` local (sin imprimirlas), pide una frase corta a cada proveedor, comprueba que el audio no está vacío ni en silencio y anota «verificado con el proveedor» en `docs/operaciones/lexvox-configuracion.md` §7. Lo ejecuta el propietario. _Hecho y ejecutado el 2026-12-20 con las claves del propietario (cargadas desde `.env` por el propio script, sin leerlas ni mostrarlas): Gemini con `gemini-3.8-flash-tts` → OK, 210 240 bytes, 24 000 Hz, 4 380 ms de audio, 3,3 s; OpenAI con `gpt-4o-mini-tts` → OK, 324 000 bytes, 24 000 Hz, 6 750 ms, 2,2 s. Límites: una sola voz y un texto de 77 caracteres; **no verificada** la petición de dos voces de Gemini, ni textos largos, ni los otros modelos, ni las tarifas reales. La documentación de Gemini ya describe un formato de petición nuevo (`speech_metadata`, `voice`); el adaptador actual funcionó, pero conviene vigilar su cambio. OpenAI marca `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` como obsoletos con apagado previsto el 2027-01-06: hay que revisar el modelo antes._
- [ ] T057 [F3] [Opus] Checkpoint de F3 (solo tras autorización): lo anterior más `quickstart.md` fase 3 y `pnpm validate` completo.

---

## Dependencies & Execution Order

- **Fundacional (T004–T006)** bloquea todo lo demás: sobre todo T004 (bienvenida 0) antes de T009–T014.
- **US1 F1 (T007–T014)** no depende de código; **US1 F2 (T015–T016)** depende del contrato (T015 primero).
- **US2**: T015 antes de T017–T034; T017 → T018 → T019; T021 → T022 → T023; T026 → T027 → T028; T030 → T031 → T034 (con T032 y T033); T035 al final.
- **US3 (F3)** solo tras T036 y la autorización: T037 → T038 → T039–T042 [P] → T043 → T044 → T045 → T046.
- **US4**: T049, T051 [P] tras T018 y T033; T052–T054 no dependen de código (pueden hacerse desde el principio).

### Paralelismo

- T002, T003, T007, T011 [P] al inicio.
- T017, T020, T021, T024, T025, T029, T032 [P] entre sí tras T015.
- T039, T040, T041, T042 [P] en F3.
- T049, T050, T051 [P].
- Con subagentes en worktrees: (a) T004–T014 (F1), (b) T017–T020 + T029, (c) T021–T025, (d) T030–T035; T052–T054 por separado. Conflictos esperados en `ai/service.ts` (T018, T023, T024, T027, T029): se integran en serie.

## Implementation Strategy

1. **MVP**: Fundacional + US1 F1 (configuración y bienvenida 0) → LexVox puede registrarse y operar con las operaciones existentes, aunque sin tope de salida.
2. **Incremento 2**: US2 (T015–T035) → reserva ajustada, errores accionables, estado público con precios.
3. **Incremento 3**: US4 en paralelo (verificaciones documentales no necesitan código).
4. **Incremento 4 (solo autorizado)**: US3 voz.

## Resumen de tareas

| Fase de entrega           | Tareas                    |
| ------------------------- | ------------------------- |
| Fundacional (F1)          | T004–T006 (3)             |
| Setup / documentación     | T001–T003 (3)             |
| US1 F1                    | T007–T014 (8)             |
| US1 F2                    | T015–T016 (2)             |
| US2 F2                    | T017–T035 (19)            |
| US3 F3 (solo planificada) | T036–T048 (13)            |
| US4                       | T049–T054 (6; T050 es F3) |
| Cierre                    | T055–T057 (3)             |
| **Total**                 | **57**                    |
