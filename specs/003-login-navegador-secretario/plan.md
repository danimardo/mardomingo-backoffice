# Implementation Plan: Inicio de sesión y registro de apps de escritorio mediante el navegador

**Branch**: `003-login-navegador-secretario` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-login-navegador-secretario/spec.md`

## Summary

Secretario AI (Tauri 2) y las futuras apps de escritorio inician sesión o se registran en el navegador y vuelven a la app con una sesión de app ya existente (token opaco, 30 días deslizantes). Se implementa **Authorization Code + PKCE (S256) con retorno por loopback** (RFC 7636, RFC 8252; ADR 0013 «Propuesto»): una página de autorización con confirmación explícita en la web, un canje `POST /api/v1/auth/token` y una tabla `oauth_authorizations` con solo resúmenes. Todo dentro de `accounts`, con ajustes por app en `apps`. `POST /auth/login` no cambia. Hallazgo de diseño: `form-action 'self'` obliga a volver a la app desde una página intermedia, no con una redirección 303 del formulario (`research.md` D-08).

## Technical Context

**Language/Version**: TypeScript 5.x estricto sobre Node 24.21.0 (fijado por la constitución; sin cambios).

**Primary Dependencies**: SvelteKit 2 + Svelte 5, Drizzle + `better-sqlite3`, Zod (+ `zod-openapi`), Better Auth. **Sin dependencias nuevas**: SHA-256, CSPRNG y comparación en tiempo constante salen de `node:crypto`.

**Storage**: SQLite (Drizzle). **Una migración**: tabla nueva `oauth_authorizations` y recreación de `auth_rate_limits` para ampliar su `CHECK` de `scope` (SQLite no altera un `CHECK` en sitio). Ajustes por app en `app_settings` (sin migración). Ver `data-model.md` y `docs/operaciones/migraciones.md`.

**Testing**: Vitest (dominio puro, integración con SQLite real, componente), `test:http` contra el build, Playwright para las páginas nuevas (flujo completo con servidor local simulando la app, sin JavaScript, a11y en ambos temas, Chromium/Firefox/WebKit para la página intermedia). `pnpm test:trace` para `CA` → test. Cliente de pruebas `tests/builders/desktop-client.ts`.

**Target Platform**: contenedor Docker en Coolify, una instancia (ADR 0002), `https://backend.mardomingo.com` (ADR 0010), producción cerrada hasta el lanzamiento (ADR 0011). Cliente: Tauri 2 en Windows y Linux (**no verificado desde este repositorio**).

**Project Type**: servicio web (monolito modular SvelteKit): API `/api/v1` y web.

**Performance Goals**: el flujo completo con sesión web abierta, en ≤ 10 s y 2 acciones (SC-001); canje < 200 ms p95 (una lectura y dos escrituras en una transacción).

**Constraints**: constitución III (seguridad: validación exacta del retorno, CSRF por comprobación de origen, un solo uso, límites), XI (registro sin secretos), XII (validación en fronteras con Zod), XIII/IX (páginas con UXEF y tokens), VI (contrato primero), IV (fronteras de ARCHITECTURE.md). El token jamás viaja en la redirección.

**Scale/Scope**: 1 tabla nueva, 3 rutas web (`/autorizar`, `/autorizar/[id]`, página intermedia dentro de las acciones), 1 endpoint de API, 2 ajustes por app, 1 código de error nuevo, 7 eventos de registro.

## Constitution Check

_GATE: pasa antes de la Fase 0 y se revalida tras el diseño (Fase 1)._

| Principio                          | Evaluación                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I. Integridad del dinero           | **No aplica.** No toca saldo, reservas ni ledger.                                                                                                                                                                                                                                                                                                                                    |
| II. Privacidad por diseño          | **Cumple.** No se guarda contenido; solo resúmenes de identificador y código, el desafío (público por diseño), el retorno y el `state`; todo se purga a las 24 h y se borra con la cuenta (cascada). El nombre de equipo es un dato mínimo ya existente en la sesión.                                                                                                                |
| III. Seguridad                     | **Cumple, con verificación pendiente.** Retorno exacto y loopback; PKCE S256 obligatorio; `state` obligatorio; código de un solo uso de 60 s con revocación ante reuso; confirmación explícita; límites por IP y app; comparación en tiempo constante; CSP global intacta. El comportamiento de la página intermedia en los tres motores **no está verificado** (T de verificación). |
| IV. Monolito modular               | **Cumple** (ver Architecture Check).                                                                                                                                                                                                                                                                                                                                                 |
| V. Test-first                      | **Cumple.** Cada tarea de código lleva su prueba antes; cada `CA` de la spec → test.                                                                                                                                                                                                                                                                                                 |
| VI. Contrato primero               | **Cumple.** La primera tarea de implementación aplica `contracts/api-v1-delta.md` a `docs/api/api-v1.md` y `openapi-v1.json`; el test de contrato actual debe pasar.                                                                                                                                                                                                                 |
| VII. Multi-app                     | **Cumple.** Todo se parametriza por app (`browser_login_enabled`, camino de retorno); sin literales de `secretario`.                                                                                                                                                                                                                                                                 |
| VIII. Configurable sin redesplegar | **Cumple.** El flujo se activa por app en el panel; los límites (20/min, 10/15 min, 60 s, 10 min) son ajustes con valor por defecto, no constantes sueltas.                                                                                                                                                                                                                          |
| IX. Accesibilidad / XIII. Diseño   | **Cumple por diseño.** Páginas con `AuthCard` y componentes de `components/ui                                                                                                                                                                                                                                                                                                        | layout`, etiquetas, foco inicial en el título, formulario nativo sin JavaScript, tema claro y oscuro con tokens; regiones según `docs/ui/arquitectura-visual.md`(como`login`). Se verifica con axe y la matriz UX. |
| X. Simplicidad operativa           | **Cumple.** Sin servicios nuevos ni claves; sin token de refresco.                                                                                                                                                                                                                                                                                                                   |
| XI. Registro sin contenido         | **Cumple.** Eventos con `appId`, `reason` y `requestId`; nunca `code`, `code_verifier`, `state`, token ni `redirect_uri`. Prueba específica.                                                                                                                                                                                                                                         |
| XII. Validación en las fronteras   | **Cumple.** Cuerpo del canje con `strictObject`; query de `/autorizar` con esquema Zod; retorno parseado con `URL` y comprobado por componentes.                                                                                                                                                                                                                                     |

Resultado: sin violaciones. Riesgos abiertos: verificación en navegadores (D-08) y en Tauri 2 (no verificables aquí).

## Architecture Check

Evaluado contra `ARCHITECTURE.md` §12.

- [x] **Cumple la constitución** (tabla anterior).
- [x] **Ubicación de ficheros (§7).** Dominio puro en `accounts/domain/` (`redirect-uri.ts`, `pkce.ts`, `oauth-state.ts`); acceso a datos en `accounts/oauth-repository.ts`; orquestación en `accounts/oauth.ts` (solicitar, aprobar, cancelar, canjear, purgar); contrato Zod en `accounts/contract.ts`; eventos en `accounts/events.ts`; tabla en `accounts/schema.ts`; rutas finas en `src/routes/api/v1/auth/token/+server.ts` y `src/routes/(web)/(public)/autorizar/…`; textos en `messages/es.json`.
- [x] **Aristas nuevas** (solo `index.ts` de funcionalidades anteriores):

  | Desde                     | Hacia       | Para qué                                                                           | ¿Permitida?                                     |
  | ------------------------- | ----------- | ---------------------------------------------------------------------------------- | ----------------------------------------------- |
  | `accounts` (8)            | `apps` (3)  | leer el ajuste `browser_login_enabled`, el camino de retorno y el estado de la app | Sí (ya depende de `apps` para el login por app) |
  | `accounts` (8)            | `legal` (4) | documentos pendientes de aceptar y su aceptación en la confirmación                | Sí (ya los usa el login y `/me/accept-terms`)   |
  | ruta `/autorizar`         | `accounts`  | solicitud, aprobación, cancelación y estado de la sesión web                       | Sí: las rutas importan solo `index.ts`          |
  | ruta `/api/v1/auth/token` | `accounts`  | canje                                                                              | Sí                                              |

  Ninguna funcionalidad posterior se importa. `accounts` no importa `protections` (11): el mantenimiento y la versión mínima los comprueba la ruta/`handle`, como hoy en el login.

- [x] **Tablas.** `oauth_authorizations` (dueña `accounts`); la FK `app_id` hacia `apps` y `user_id` hacia `user` se declaran importando su `schema.ts` solo para `references()`. `auth_rate_limits` (ya de `accounts`) se recrea.
- [x] **Transacciones** las abre el servicio que orquesta, sin `await` dentro: el canje (comprobar, marcar `redeemed`, crear la sesión) en una sola transacción.
- [x] **Reutiliza lo existente**: la emisión de sesión de `POST /auth/login` (se extrae a una función interna compartida sin cambiar su contrato ni sus tests), `authRateLimits`, `safeRedirect`, `AuthCard`, el helper de form actions y `formStateOf`, la comprobación de origen de `handle` para formularios.
- [x] **Abstracciones nuevas justificadas**: ninguna capa nueva; funciones puras en `domain/` porque la validación del retorno y de PKCE son reglas de seguridad que se prueban de forma exhaustiva y aislada.
- [x] **Eventos** nuevos en `accounts/events.ts`: `accounts.oauth.authorize_started|authorize_rejected|approved|denied|token_issued|token_rejected|code_replayed` (sin datos sensibles).
- [x] **Estrategia de tests**: `Historias.md` 15; dominio, integración, `test:http`, Playwright y arquitectura (21 reglas existentes).
- [x] **Interfaz**: dos páginas (confirmación y error/caducidad) y una intermedia; componentes del sistema, sin colores literales; catálogo `src/lib/design-catalog/` consultado antes de crear nada. Se registran con su región UI en `docs/ui/arquitectura-visual.md` **solo si se añade una región nueva** (se prevé reutilizar la de las pantallas de cuenta; si el contrato visual exige cambio, se detiene y se propone).
- [x] **Seguridad**: Bearer no aplica en la web; el canje es público pero sin cookies ni `Authorization`; límites y mensaje único `INVALID_GRANT`; ninguna fuga del motivo.
- [x] **Impacto en otras funcionalidades y en el OpenAPI**: `accounts` (nueva superficie), `apps` (ajustes), panel de administración de la app (dos campos), OpenAPI (`/auth/token`, `INVALID_GRANT`), guía de pruebas para agentes. `secretario` solo se ve afectada si se activa el ajuste.
- [x] **Reglas rotas**: ninguna. Se propone el ADR 0013 (estado «Propuesto») por la superficie de seguridad nueva y la migración.

## Project Structure

### Documentation (this feature)

```text
specs/003-login-navegador-secretario/
├── plan.md              # Este fichero
├── research.md          # Fase 0: decisiones D-01…D-17
├── data-model.md        # Fase 1: tabla, estados, ajustes, límites y eventos
├── quickstart.md        # Fase 1: cómo validarlo de extremo a extremo
├── contracts/
│   └── api-v1-delta.md  # Fase 1: página de autorización y POST /auth/token
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/lib/server/features/accounts/
├── schema.ts                      # + oauth_authorizations, ámbitos oauth_* en AUTH_RATE_SCOPES
├── contract.ts                    # + AuthorizeQuery, TokenRequestBody
├── oauth.ts                       # solicitar, aprobar, cancelar, canjear, purgar (orquestación)
├── oauth-repository.ts            # acceso a oauth_authorizations
├── sessions.ts / service.ts       # emisión de sesión de app extraída y compartida con /auth/login
├── events.ts                      # + eventos accounts.oauth.*
└── domain/
    ├── redirect-uri.ts            # validación exacta del retorno loopback (puro)
    ├── pkce.ts                    # S256 y comprobación en tiempo constante (puro)
    └── oauth-state.ts             # transiciones del estado de la solicitud (puro)

src/routes/
├── api/v1/auth/token/+server.ts           # canje
└── (web)/(public)/autorizar/
    ├── +page.server.ts                    # valida y crea la solicitud, redirige a /autorizar/<id>
    └── [id]/{+page.server.ts,+page.svelte}  # confirmación, acciones ?/permitir y ?/cancelar, página intermedia

drizzle/00NN_oauth_authorizations.sql      # tabla nueva y recreación de auth_rate_limits
docs/api/                                  # api-v1.md y openapi-v1.json (contrato primero)
docs/operaciones/migraciones.md            # orden de despliegue y vuelta atrás de la migración
docs/adr/0013-login-de-apps-de-escritorio-con-codigo-y-pkce.md   # Propuesto
tests/builders/desktop-client.ts           # cliente de pruebas que simula la app de escritorio
e2e/oauth.spec.ts                          # flujo completo, sin JavaScript, a11y y los tres motores
```

**Structure Decision**: se amplía `accounts` (dueña de sesiones) sin funcionalidad nueva ni carpetas de primer nivel. El dominio sensible va en `domain/` como funciones puras para probarlo de forma exhaustiva.

## Complexity Tracking

| Elemento                                   | Por qué hace falta                                                                | Alternativa más simple descartada                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Página intermedia para volver a la app     | `form-action 'self'` bloquea la redirección 303 a `127.0.0.1` en Chromium         | Relajar la CSP global: debilita una defensa de toda la web (queda como plan B solo para estas rutas) |
| Recrear `auth_rate_limits` en la migración | El `CHECK` de `scope` no admite los ámbitos nuevos y SQLite no lo altera en sitio | Un contador propio en `oauth_authorizations`: dos mecanismos de límites en `accounts`                |
| Tabla única con estados                    | La solicitud y el código comparten ciclo de vida                                  | Dos tablas: más uniones y más purgas sin ganancia                                                    |
| Extraer la emisión de sesión               | Evitar dos caminos que creen sesiones de app                                      | Duplicar el alta de sesión en el canje: riesgo de divergencia en versión, dispositivo o caducidad    |
