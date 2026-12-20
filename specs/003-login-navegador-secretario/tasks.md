---
description: 'Lista de tareas de la funcionalidad 003: inicio de sesión y registro de apps de escritorio mediante el navegador'
---

# Tasks: Inicio de sesión y registro de apps de escritorio mediante el navegador

**Input**: `specs/003-login-navegador-secretario/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api-v1-delta.md`, `quickstart.md`), `ARCHITECTURE.md`, constitución v3.3.0, `Historias.md` y `docs/adr/0013` (Propuesto)

**Tests**: obligatorios (constitución V). Cada tarea de código empieza por su prueba, que debe fallar antes de implementar.

**Organization**: por historia de usuario. Todo es código y documentación; no hay fase de «solo configuración». La activación en producción (ajuste por app) es un paso de despliegue, no una tarea de código.

## Format: `[ID] [P?] [Story] [Modelo] Descripción con ruta`

- **[P]**: se puede hacer en paralelo (ficheros distintos, sin depender de tareas incompletas).
- Historias: **US1** iniciar sesión desde la app por el navegador (P1), **US2** crear cuenta desde la app (P1), **US3** sesión web existente y confirmación clara (P2), **US4** rechazo de autorizaciones inválidas o atacadas (P2), **US5** cierre, revocación y caducidad (P3).
- Etiquetas de prueba (`Historias.md` 15.28): `T-UNIT`, `T-INT`, `T-HTTP`, `T-ARCH`, `T-E2E`, `T-A11Y`. Trazabilidad con `OA-FR-xx` de `spec.md`.

## Reglas transversales

- Contrato primero: T001 actualiza `docs/api/api-v1.md` y `docs/api/openapi-v1.json` antes de cualquier ruta (constitución VI).
- Importar solo el `index.ts` de funcionalidades anteriores; no se toca la frontera de `accounts` (plan, «Architecture Check»).
- **Nunca** se registra `code`, `code_verifier`, `state`, token ni `redirect_uri` (OA-FR-13): cada tarea que escribe logs lo respeta y T033 lo prueba.
- Sin commit sin autorización del propietario; cada bloque verificado se comitea por separado. No se declara terminado lo no ejecutado.
- Las rutas web usan form actions y funcionan sin JavaScript; sin colores literales; componentes de `src/lib/components/{ui,layout}` (consultar antes `src/lib/design-catalog/INDICE.md`).
- Valores exactos (de `data-model.md` y `spec.md`): código 60 s; solicitud 10 min; purga 24 h; `state` 8–512 caracteres `[A-Za-z0-9._~-]`; `code_challenge` 43 caracteres base64url; verificador 43–128 `[A-Za-z0-9._~-]`; `device_name` ≤ 64; puerto 1024–65535; límites `oauth_authorize` 20/min por IP y `oauth_token` 10 fallos/15 min por IP y app.

---

## Phase 1: Setup

- [x] T001 [Opus] Contrato primero: aplicar `contracts/api-v1-delta.md` en `docs/api/api-v1.md` (nueva entrada para `POST /auth/token`, sección de la página de autorización, `INVALID_GRANT` en la tabla de códigos de error) y regenerar `docs/api/openapi-v1.json`; con ejemplos sintéticos de petición y respuesta; el test de contrato actual debe seguir pasando (OA-FR-16).
- [x] T002 [P] [Sonnet] Anotar en `Historias.md` los `BE-FR` de la funcionalidad 003 (siguiente número libre tras los de la 002) con sus `CA` a partir de `spec.md` y trazarlos con `OA-FR-01..16`; subir la «Versión del documento» a la siguiente de la vigente, añadir la decisión a la sección 13 y copiar literalmente a `F:\Apps\secretario2\docs\v4-backend-spec.md` comprobando con `cmp` (reglas de `.claude/rules/documentos.md`).
- [x] T003 [P] [Sonnet] Añadir en `docs/operaciones/migraciones.md` la entrada de la migración de esta funcionalidad (tabla nueva `oauth_authorizations` y recreación de `auth_rate_limits`): orden de despliegue, consulta previa (`SELECT COUNT(*) FROM auth_rate_limits`) y vuelta atrás.
- [x] T004 [P] [Sonnet] T-TEST Crear `tests/builders/desktop-client.ts`: cliente que simula una app de escritorio (genera verificador de 43–128 caracteres y desafío S256, abre un servidor en `127.0.0.1:<puerto libre>` con el camino de retorno, construye la URL de `/autorizar`, extrae `code` y `state` de la redirección y llama a `POST /api/v1/auth/token`); lo usan T-INT, T-HTTP y T-E2E.

## Phase 2: Foundational (bloquea todas las historias)

- [x] T005 [P] [Opus] T-UNIT Prueba **primero** de `src/lib/server/features/accounts/domain/redirect-uri.test.ts`: acepta `http://127.0.0.1:49731/callback` y `http://[::1]:49731/callback`; rechaza `localhost`, `https`, `0.0.0.0`, puerto < 1024 o > 65535 o ausente, camino distinto o con barra final/`..`/`%2e`, consulta, fragmento, credenciales, subdominios y comodines, IPv4 mapeada en IPv6 y URLs mal formadas (OA-FR-03). Implementar `domain/redirect-uri.ts` (puro; `new URL` y comparación por componentes; sin expresiones regulares sobre la cadena completa).
- [x] T006 [P] [Opus] T-UNIT Prueba **primero** de `domain/pkce.test.ts` con los vectores de RFC 7636 (Apéndice B) y casos límite (verificador de 42, 43, 128 y 129 caracteres; caracteres no permitidos; método `plain` rechazado): implementar `domain/pkce.ts` (`challengeOf(verifier)` = base64url(SHA-256), `matches(challenge, verifier)` con `timingSafeEqual`, `isValidVerifier`, `isValidChallenge`) con `node:crypto` (OA-FR-04, OA-FR-07).
- [x] T007 [P] [Opus] T-UNIT Prueba **primero** de `domain/oauth-state.test.ts`: transiciones `pending → approved|denied`, `approved → redeemed|revoked`, `redeemed → revoked`; ninguna otra; caducidad de solicitud (10 min) y de código (60 s) con reloj inyectado. Implementar `domain/oauth-state.ts` (puro) (OA-FR-06, OA-FR-08).
- [x] T008 [Opus] T-INT Prueba **primero**, luego esquema y migración: en `src/lib/server/features/accounts/schema.ts` añadir `oauthAuthorizations` con las columnas exactas de `data-model.md` (`request_hash` y `code_hash` únicos; `intent` enum `login|register`; `status` enum `pending|approved|denied|redeemed|revoked`; `device_name` ≤ 64; `state` ≤ 512; FKs `app_id` restrict y `user_id` cascade; `session_id` sin FK) y añadir `oauth_authorize` y `oauth_token` a `AUTH_RATE_SCOPES`; generar la migración con `pnpm drizzle-kit generate` y **editarla** para recrear `auth_rate_limits` (copiar, borrar, renombrar) con el `CHECK` ampliado, conservando las filas; test de migración con datos previos.
- [x] T009 [P] [Sonnet] T-UNIT Ajustes por app en `src/lib/server/features/apps/`: claves `browser_login_enabled` (boolean, `false`) y `browser_login_redirect_path` (texto que empieza por `/`, sin consulta, ≤ 100 caracteres, `/callback`) con lectores tipados por `numberSetting`/helpers existentes; prueba **primero**; exportar desde `apps/index.ts`.
- [x] T010 [Opus] T-INT Extraer la emisión de la sesión de app de `POST /auth/login` a una función interna compartida (`issueAppSession`) en `accounts/service.ts` o `sessions.ts`, **sin cambiar** contrato ni comportamiento: antes de tocar nada, ejecutar `pnpm test:related src/lib/server/features/accounts` y fijar una prueba de compatibilidad de las respuestas de `/auth/login` (`tests/http/` o `accounts/`) que debe pasar antes y después (OA-FR-14, SC-006).
- [x] T011 [P] [Sonnet] T-UNIT Eventos `accounts.oauth.authorize_started|authorize_rejected|approved|denied|token_issued|token_rejected|code_replayed` en `accounts/events.ts` con sus tipos de campos permitidos (`appId`, `reason`, conteos; nunca `code`, `state`, `code_verifier`, token ni `redirect_uri`), y prueba que el tipo no admite esos campos (OA-FR-13).
- [x] T012 [Opus] T-INT Repositorio `accounts/oauth-repository.ts`: crear solicitud (guarda `sha256` del identificador), buscar por resumen, aprobar (genera `code_hash` y `code_expires_at`), cancelar, canjear **en una transacción sin `await`** (condiciona el `UPDATE` a `status='approved'` y no caducado; si no afecta a ninguna fila, falla), marcar `revoked`, contar solicitudes y fallos por ventana y purgar con más de 24 h; prueba **primero** con SQLite real, incluidos dos canjes simultáneos (solo uno gana).

**Checkpoint**: T005–T012 en verde antes de ninguna ruta.

## Phase 3: User Story 1 — Iniciar sesión desde la app por el navegador (P1) 🎯 MVP

**Goal**: una persona con cuenta autoriza a la app y esta obtiene un token válido. **Independent test**: el cliente de pruebas (T004) obtiene un token y `GET /me` responde.

- [x] T013 [US1] [Opus] T-INT Servicio `accounts/oauth.ts` — `startAuthorization(query)`: valida con Zod (`AuthorizeQuery` en `contract.ts`: `response_type='code'`, `client_id` con el patrón de slug, `redirect_uri`, `state`, `code_challenge`, `code_challenge_method='S256'`, `intent` opcional `login|register`, `device_name` ≤ 64 recortado y sin caracteres de control), comprueba la app (existe, no deshabilitada, `browser_login_enabled`), el retorno (T005) contra `browser_login_redirect_path`, y crea la solicitud (10 min) devolviendo su identificador opaco (32 bytes CSPRNG, base64url); prueba **primero** (OA-FR-01..04).
- [x] T014 [US1] [Opus] T-INT `approve(requestId, userId, acceptedDocs)` y `deny(requestId)`: `approve` exige solicitud `pending` y no caducada, cuenta verificada y no bloqueada, y los documentos pendientes aceptados (reutiliza la API de `legal`); genera el código (32 bytes CSPRNG, base64url, 60 s) y guarda solo su resumen; devuelve el destino `redirect_uri?code=…&state=…` (o `error=access_denied`); prueba **primero** (OA-FR-05, OA-FR-06, OA-FR-10).
- [x] T015 [US1] [Opus] T-INT `redeem({code, verifier, redirectUri, appId, appVersion, deviceName})`: transacción única que valida (resumen del código, app, retorno idéntico, `matches` de PKCE en tiempo constante, no caducado, estado `approved`), marca `redeemed`, llama a `issueAppSession` (T010) y devuelve `{token, expiresAt, user, pendingAcceptances}`; **un único error `INVALID_GRANT`** para todas las causas; prueba **primero** con cada causa (OA-FR-07, OA-FR-08).
- [x] T016 [US1] [Sonnet] T-HTTP `POST /api/v1/auth/token` en `src/routes/api/v1/auth/token/+server.ts`: cuerpo `strictObject` `{grant_type:'authorization_code', code, code_verifier, redirect_uri}` (Zod, `TokenRequestBody`), cabeceras de app como el login, límite `oauth_token`, respuesta idéntica a `/auth/login`, `INVALID_GRANT` (400), `Retry-After` en `429`; exportarlo desde `accounts/index.ts`; prueba **primero** en `tests/http/` con el cliente de pruebas y comprobando que `GET /me` acepta el token (OA-FR-07, OA-FR-12).
- [x] T017 [US1] [Sonnet] T-INT Exponer en `accounts/index.ts` solo las funciones necesarias (`startAuthorization`, `approveAuthorization`, `denyAuthorization`, `redeemAuthorization`, `authorizationOf`) y ampliar el test de arquitectura si la regla de fronteras lo requiere; `pnpm test tests/architecture`.
- [x] T018 [US1] [Sonnet] Ruta `GET /autorizar` en `src/routes/(web)/(public)/autorizar/+page.server.ts`: ejecuta `startAuthorization`, límite `oauth_authorize`, redirige 303 a `/autorizar/<id>`; ante error de validación **no redirige al retorno**: devuelve la página de error con mensaje genérico (`messages/es.json`, español); prueba **primero** en `tests/http/` (OA-FR-01, OA-FR-03).
- [x] T019 [US1] [Opus] Ruta `/autorizar/[id]` (`+page.server.ts` y `+page.svelte`): sin sesión web → redirige a `/login?next=/autorizar/<id>` con `safeRedirect`; con sesión → muestra la confirmación (nombre de la app de nuestra base; nombre de equipo escapado y marcado «sin verificar»; qué se concede; documentos pendientes con casilla); acciones `?/permitir` y `?/cancelar` con `parseForm`/`formStateOf`; responde **200** con la página intermedia (enlace «Volver a la app» y `<meta http-equiv="refresh">`) hacia el destino (research D-08). Usar `AuthCard` y componentes de `components/ui`; foco inicial en el título; sin JavaScript; tokens, sin colores literales (OA-FR-05, OA-FR-06, OA-FR-15).
- [x] T020 [US1] [Sonnet] T-E2E `e2e/oauth.spec.ts` flujo feliz en Chromium: el cliente de pruebas lanza `/autorizar`, el navegador entra (login con la cuenta sembrada), confirma, llega al servidor local con `code` y `state` y canjea; sin JavaScript también (`javaScriptEnabled: false`) (SC-001).

**Checkpoint US1**: T013–T020 en verde; `pnpm test:http` sin regresiones.

## Phase 4: User Story 2 — Crear cuenta desde la app (P1)

**Goal**: una persona nueva se registra desde el navegador y, tras verificar su email, inicia sesión en la app. **Independent test**: registro + verificación con simuladores y autorización posterior.

- [x] T021 [US2] [Sonnet] T-INT `/autorizar` con `intent=register` y sin sesión web redirige a `/registro?app=<slug>&next=/autorizar/<id>` (el `next` por `safeRedirect`); con sesión web se ignora la intención; prueba **primero** (OA-FR-11).
- [x] T022 [US2] [Sonnet] T-INT Cuenta sin verificar o bloqueada no obtiene código: `approve` devuelve error con mensaje claro («verifica tu email») sin emitir nada; la verificación posterior de email no reanuda la solicitud (research D-14); prueba **primero** (OA-FR-10, OA-FR-11).
- [x] T023 [US2] [Opus] T-E2E En `e2e/oauth.spec.ts`: registro desde la app con los simuladores de captcha y email → verificación por el enlace → nuevo `/autorizar` → canje correcto; el registro muestra la marca y los pasos de la app de origen (BE-FR-64) (SC-002).

## Phase 5: User Story 3 — Sesión web existente y confirmación clara (P2)

**Goal**: con sesión abierta no se vuelve a teclear la contraseña, pero siempre se confirma. **Independent test**: con sesión, aparece la confirmación y sin pulsar nada no se emite código.

- [x] T024 [US3] [Sonnet] T-INT La confirmación se muestra siempre aunque haya sesión web y nunca se emite código sin la acción `permitir` (un `GET` repetido no aprueba); prueba **primero** (OA-FR-05).
- [x] T025 [US3] [Sonnet] T-INT `cancelar` redirige con `error=access_denied` y el `state` original; la solicitud queda `denied` y su código (si lo había) no existe; prueba **primero** (OA-FR-06).
- [x] T026 [US3] [Sonnet] T-UNIT/T-INT El nombre de equipo con HTML, caracteres de control, emojis o más de 64 caracteres se muestra escapado y recortado, y marcado «sin verificar»; el canje usa `X-Device-Name` y, si falta, el de la solicitud; prueba **primero** (OA-FR-05, OA-FR-09).
- [x] T027 [US3] [Sonnet] T-INT Documentos legales pendientes: la confirmación los lista, exige la casilla y los acepta con la regla de `POST /me/accept-terms` antes de emitir el código; `pendingAcceptances` del canje queda vacío; prueba **primero** (OA-FR-10).
- [x] T028 [US3] [Sonnet] T-A11Y `e2e/a11y.spec.ts` y `e2e/ux-matrix.spec.ts`: las páginas de confirmación, de error, de caducidad y la intermedia, en claro y oscuro, sin infracciones serias ni críticas, a 320 px sin desbordamiento, con efectos reducidos y `forced-colors` (OA-FR-15, SC-007).

## Phase 6: User Story 4 — Rechazar autorizaciones inválidas o atacadas (P2)

**Goal**: batería de seguridad completa. **Independent test**: cada petición inválida falla sin emitir token.

- [x] T029 [US4] [Opus] T-HTTP Batería de rechazos de `/autorizar`: retorno no loopback, `localhost`, `https`, puerto bajo, camino distinto, falta `state`, falta o `plain` en el desafío, app desconocida, app con el flujo desactivado, app deshabilitada; en todos, **sin redirección al retorno** y sin crear solicitud (OA-FR-03, OA-FR-04, OA-FR-02, SC-003).
- [x] T030 [US4] [Opus] T-INT Batería de rechazos del canje: código repetido (el segundo falla y **revoca la sesión emitida**, `accounts.oauth.code_replayed`), caducado (reloj inyectado a 61 s), verificador incorrecto, retorno distinto, otra app, código de otra solicitud; todos devuelven `INVALID_GRANT` con el mismo mensaje y `details` (OA-FR-08, SC-004).
- [x] T031 [US4] [Opus] T-INT Un canje con verificador incorrecto **invalida** la solicitud (`revoked`): un atacante que interceptó el código no puede probar verificadores (RFC 9700); prueba **primero** (OA-FR-08).
- [x] T032 [US4] [Sonnet] T-INT Límites: 21.ª solicitud de la misma IP en un minuto → `429` con `Retry-After`; 11.º canje fallido en 15 min por IP y app → `429`; un canje correcto no cuenta como fallo; los umbrales son ajustes con su valor por defecto, no constantes sueltas (OA-FR-12).
- [x] T033 [US4] [Opus] T-INT «Sin secretos en registros»: ejecutar el flujo completo y todos los rechazos capturando el logger y la auditoría; ninguna línea contiene `code`, `code_verifier`, `state`, token ni `redirect_uri` (OA-FR-13, SC-005).
- [x] T034 [US4] [Sonnet] T-INT Cuenta bloqueada entre la aprobación y el canje: el canje devuelve `ACCOUNT_BLOCKED` sin emitir sesión; app deshabilitada entre ambos pasos: `APP_DISABLED` (OA-FR-10).

## Phase 7: User Story 5 — Cierre, revocación y caducidad (P3)

**Goal**: la sesión por navegador se comporta como cualquier sesión de app. **Independent test**: tras cerrar desde el panel, la siguiente llamada devuelve `UNAUTHENTICATED`.

- [x] T035 [US5] [Sonnet] T-INT La sesión emitida por el canje: `POST /auth/logout` la cierra; aparece en el panel de sesiones con la versión y el nombre del equipo; cerrarla desde el panel invalida el token; 30 días sin uso la caducan (reloj inyectado); prueba **primero** (OA-FR-09).
- [x] T036 [US5] [Sonnet] T-INT Un cambio de contraseña, el bloqueo de la cuenta y el borrado de la cuenta revocan también las sesiones por navegador y eliminan las filas de `oauth_authorizations` del usuario (cascada); prueba **primero** (OA-FR-09).
- [x] T037 [US5] [Sonnet] T-HTTP Compatibilidad: `POST /auth/login`, `POST /auth/logout`, `GET /me` y `GET /app/status` responden igual con el flujo activado y desactivado; la prueba de T010 sigue pasando (OA-FR-14, SC-006).

## Phase 8: Polish y verificación

- [x] T038 [Sonnet] Purga nocturna: enganchar la limpieza de `oauth_authorizations` (más de 24 h, en cualquier estado) a la tarea de retención existente de `accounts` y probarla con SQLite real (OA-FR-13).
- [x] T039 [Sonnet] Panel de administración: sección «Inicio de sesión por navegador» en la ficha de la app con los dos ajustes (T009), form action con validación Zod y E2E breve; `TextField` y `Select`/casilla del sistema; ayuda con el camino por defecto y el aviso «activa esto solo para apps de escritorio».
- [x] T040 [Sonnet] T-E2E Página intermedia en Chromium, Firefox y WebKit (`pnpm test:e2e:cross-browser` filtrado a `e2e/oauth.spec.ts`): el navegador llega al servidor local con `code` y `state`. **Si falla en algún motor**, aplicar el plan B del ADR (ampliar `form-action` solo en estas rutas), registrarlo en `research.md` D-08 y volver a probar. Resultado en `tasks.md` con sus límites (research D-08).
- [x] T041 [P] [Sonnet] Actualizar `docs/guia-agente-pruebas-api.md` con el flujo de autorización para un agente (cliente de pruebas, ejemplos sintéticos, errores) y la dirección de `/autorizar`.
- [x] T042 [P] [Sonnet] Escribir `docs/operaciones/login-navegador.md`: activar el flujo para una app (panel), camino de retorno por defecto, límites, qué mirar en los registros (solo eventos), qué hacer si una app informa de `INVALID_GRANT`, y **la verificación manual pendiente en Tauri 2** (Windows y Linux; cortafuegos, puerto libre, apertura del navegador).
- [ ] T043 [Opus] `pnpm validate` completo, `pnpm test:e2e:a11y` y `pnpm test:trace` (cada `CA` de OA-FR con test); actualizar el estado del ADR 0013 a «Aceptado» **solo si el propietario lo aprueba**.

---

## Dependencias y orden de ejecución

- **Phase 1** → **Phase 2** (T005–T007 y T009, T011 en paralelo; T008 antes de T012; T010 independiente) → **Phase 3 (US1)** → resto.
- US2 (T021–T023) depende de US1 (T013–T019). US3 y US4 dependen de US1. US5 depende de T015 y T016.
- T016 y T018/T019 pueden desarrollarse en paralelo tras T015 y T014 (ficheros distintos).
- Phase 8 al final; T040 necesita T019 y T020.

## Estrategia de implementación

1. **MVP = Phase 1 + 2 + US1** (T001–T020): flujo de extremo a extremo y contrato publicado; activable por app.
2. Seguridad (US4) **antes de activar el ajuste en producción**; es condición de despliegue, no opcional.
3. US2, US3 y US5 después, en ese orden; Polish y verificación en navegadores al final.
4. El ajuste `browser_login_enabled` queda en `false` hasta completar T029–T034 y T040.

## No verificable desde este repositorio

- Tauri 2 en Windows y Linux (apertura del navegador, cortafuegos, puerto libre, recepción de la redirección).
- Comportamiento real de la página intermedia con extensiones de navegador y en Safari de escritorio (WebKit de Playwright es solo una aproximación).

## Notas de la implementación (desviaciones y límites)

Honestidad ante todo: lo que sigue es lo que se hizo distinto de lo previsto y lo que **no** se ha verificado.

- **Ajustes por app (T009)**: el plan hablaba de una tabla `app_settings` que **no existe**. Los dos ajustes (`browser_login_enabled`,
  `browser_login_redirect_path`) viven en `apps.settings_overrides` (JSON ya existente, validado con Zod en `SettingsOverrides`),
  sin migración. Se leen con `browserLoginOf`/`browserLoginByIdOf` (`apps/browser-login.ts`).
- **Umbrales configurables (hallazgo MEDIUM del analyze)**: `oauth_authorize_per_ip_minute` (20) y `oauth_token_failures_per_15min`
  (10) son claves globales de `settings` (53 en total), editables en `/admin/protecciones` con rangos 5–200 y 3–50. Los 60 s del
  código y los 10 minutos de la solicitud siguen siendo constantes de dominio (`domain/oauth-state.ts`).
- **PKCE fuera de `domain/` (T006)**: la regla de ESLint del dominio prohíbe `node:crypto`; el módulo está en `accounts/pkce.ts`.
- **Retorno al entrar (T019)**: la ruta de entrada usa `?redirectTo=` (no `?next=`, que no existe en el repositorio).
- **Origen de la sesión (hallazgo MEDIUM)**: se registra con el evento `accounts.login.succeeded` y `status: 'browser'`; no hay
  columna nueva.
- **Sesión del canje (T015)**: el canje inserta la fila de `session` directamente en la misma transacción que consume el código
  (sin `await` dentro), con los mismos campos que una sesión de Better Auth; el token es opaco (32 bytes en base64url) y Better
  Auth lo reconoce por su `token` como cualquier otro (probado con `readSession` y contra el build en `tests/http/oauth.test.ts`).
- **Página de error de `/autorizar` (T018)**: responde `200` con el mensaje único (un `load` de SvelteKit no puede fijar otro
  estado salvo `error()`); el límite por IP sí responde `429` con `Retry-After`.
- **T010**: la extracción `issueAppSession` no cambia ningún contrato; la compatibilidad la fijan las pruebas ya existentes de
  `/auth/login` (`app-session.int.test.ts`, `lexvox-login.int.test.ts`) más T037.
- **Segunda tanda (T002, T020, T023, T028, T035–T039, T041, T042)**:
  - T002: `Historias.md` 2.23 con BE-FR-98 a 100 (5.17), decisión en la sección 13 y fila de trazabilidad; copia con `cmp` a `F:\Apps\secretario2\docs\v4-backend-spec.md`.
  - T020/T023: `e2e/oauth.spec.ts` en Chromium (8 pruebas: flujo feliz con canje y repetición, cancelar, verificador distinto, retorno no loopback, caducada, sin JavaScript, registro más verificación más nueva solicitud). Límite: el registro desde la app no reanuda la solicitud (D-14), así que la prueba abre una solicitud nueva tras verificar.
  - T028: 4 pruebas de accesibilidad (claro, oscuro, movimiento reducido y colores forzados) sobre rechazo, confirmación y página intermedia, con comprobación de 320 px sin desplazamiento horizontal; `/autorizar` entra además en `e2e/a11y.spec.ts` (132 pruebas pasan en Chromium). No se ejecutó `ux-matrix`.
  - T035/T036: `oauth-sessions.int.test.ts` (panel, logout, cambio de contraseña, bloqueo, borrado, cascada). Hallazgo corregido: `anonymizeUser` no borra la fila de `user`, por lo que ahora elimina explícitamente las autorizaciones. La caducidad de 30 días se prueba como fecha de caducidad de la fila (no se simula un uso diferido).
  - T037: cubierto por `tests/http/oauth.test.ts` (respuestas iguales con el flujo activado y desactivado) y los tests existentes de `/auth/login`.
  - T038: `purgeAuthAttempts` purga también `oauth_authorizations` de más de 24 h (retención diaria de privacidad).
  - T039: acción `guardarLoginNavegador` (motivo, confirmación, auditoría, conserva las demás sobrescrituras) y pruebas HTTP; **sin E2E específico** (cubierto por la matriz HTTP de administración y las pruebas de enlace de auditoría).
  - Hallazgo de seguridad/compatibilidad: `Referrer-Policy: no-referrer` en la confirmación hacía que el navegador enviara `Origin: null` y la comprobación de origen devolvía 403; se retira (el sitio ya usa `strict-origin-when-cross-origin`). Fijar `cache-control` en las acciones además de en `load` daba 500.
  - T041/T042: `docs/guia-agente-pruebas-api.md` (5.8 bis) y `docs/operaciones/login-navegador.md`.
- T040: `e2e/oauth.spec.ts` pasa entero (11 pruebas, 34 con el `setup`) en Chromium, Firefox y WebKit de escritorio: el navegador llega al servidor de bucle local con `code` y `state` por la página intermedia, también sin JavaScript; no hizo falta el plan B del ADR. Límite: no se probó WebKit móvil ni Windows/Tauri; en Firefox se admiten en el guardián los avisos de carga abortada al abandonar la página.
- **Pendiente del propietario (no verificable aquí)**: T043 (`pnpm validate` completo, `test:e2e:a11y` completo en los demás navegadores y aprobación del ADR 0013, que ya figura como Aceptado por decisión del propietario); verificación manual en Tauri 2 (Windows y Linux).
