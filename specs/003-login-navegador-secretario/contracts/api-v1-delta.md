# Contrato: cambios en `/api/v1` y en la web (003)

Contrato primero (constitución VI). Este delta se aplica a `docs/api/api-v1.md` y `docs/api/openapi-v1.json` en la primera tarea de implementación (como en la spec 002) y el test de contrato existente debe seguir pasando. **Solo se añaden rutas y un código de error**; ningún campo ni ruta existente cambia.

## 1. Página de autorización (web, no es `/api/v1`)

### `GET /autorizar` _(pública, web)_ — OA-FR-01…05

Query (todos obligatorios salvo `intent` y `device_name`):

| Parámetro               | Valor                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `response_type`         | `code`                                                                                   |
| `client_id`             | slug de la app (`secretario`); coincide con `X-App-Id` en el canje                       |
| `redirect_uri`          | `http://127.0.0.1:<1024–65535>/<camino de la app>` o `http://[::1]:…`; exacta (OA-FR-03) |
| `state`                 | 8–512 caracteres `[A-Za-z0-9._~-]`                                                       |
| `code_challenge`        | 43 caracteres base64url                                                                  |
| `code_challenge_method` | `S256`                                                                                   |
| `intent`                | `login` (por defecto) o `register`                                                       |
| `device_name`           | ≤ 64 caracteres, sin verificar                                                           |

- Crea una solicitud (10 min) y **redirige 303 a `/autorizar/<id>`** (el identificador opaco sustituye a los parámetros; la URL del navegador deja de llevar el desafío).
- Errores de validación (retorno inválido, app desconocida o con el flujo desactivado, `S256` ausente, `state` ausente): **página de error en la propia web, sin redirigir al retorno**. `429` por `oauth_authorize`.
- `intent=register` y sin sesión web: redirige a `/registro?app=<slug>&next=/autorizar/<id>` (el `next` pasa por `safeRedirect`); con sesión web, la intención se ignora.

### `GET /autorizar/<id>` y acciones `?/permitir`, `?/cancelar` _(web, con formularios)_

- Sin sesión web → redirige a `/login?next=/autorizar/<id>`.
- Con sesión: muestra el nombre de la app, el nombre del equipo («sin verificar»), el texto de lo que se concede y, si hay documentos legales pendientes, su lista con casilla.
- `?/permitir`: exige las casillas pendientes, pasa la solicitud a `approved`, genera el código (60 s) y responde **200** con la página intermedia «Volviendo a la app» (enlace + `<meta http-equiv="refresh">`) hacia `redirect_uri?code=<código>&state=<state>` (decisión D-08: `form-action 'self'`).
- `?/cancelar`: pasa a `denied` y responde con la misma página intermedia hacia `redirect_uri?error=access_denied&state=<state>`.
- Cuenta bloqueada, sin verificar o app desactivada: error en la página; no se emite código.
- Solicitud caducada, ya usada o inexistente: página «Esta autorización ha caducado. Vuelve a la app y pulsa Iniciar sesión.»; sin redirección.

## 2. `POST /api/v1/auth/token` _(pública; requiere `X-App-Id`)_ — OA-FR-07, OA-FR-08, OA-FR-12, OA-FR-13

- **Cabeceras**: las de 1.2 (`X-App-Id`, `X-App-Version`, `X-Device-Name`).
- **Entrada** (`strictObject`, `application/json`):
  - `grant_type`: literal `"authorization_code"`.
  - `code`: texto 43 caracteres base64url.
  - `code_verifier`: texto 43–128 caracteres `[A-Za-z0-9._~-]`.
  - `redirect_uri`: texto; idéntico al de la solicitud.
- **Salida 200**: idéntica a `POST /auth/login`: `{ token, expiresAt, user: { email, roles }, pendingAcceptances }`. El token es opaco, ligado a la app y con caducidad deslizante de 30 días.
- **Errores**:
  - `400 VALIDATION_ERROR` (forma inválida).
  - `400 INVALID_GRANT` (**código nuevo**): código desconocido, caducado, ya usado, con otra app, otro retorno o verificador que no corresponde al desafío. **Mensaje y `details` iguales en todos los casos** (no distingue la causa).
  - `400 UNKNOWN_APP`, `503 APP_DISABLED`, `403 ACCOUNT_BLOCKED` (si la cuenta se bloqueó tras aprobar), `429 RATE_LIMITED` (`oauth_token`, con `Retry-After`).
- **Idempotencia**: no. El código se consume en la primera llamada correcta; una segunda llamada devuelve `INVALID_GRANT` y **revoca la sesión emitida** con ese código.
- **Sin `Authorization`.** Cliente público: no hay `client_secret`.
- **Eventos**: `accounts.oauth.token_issued`, `accounts.oauth.token_rejected`, `accounts.oauth.code_replayed`.

## 3. Códigos de error (tabla §2 de `api-v1.md`)

| HTTP | `code`          | Cuándo                                                                        |
| ---- | --------------- | ----------------------------------------------------------------------------- |
| 400  | `INVALID_GRANT` | Canje con código inválido, caducado, reutilizado o con verificador incorrecto |

## 4. `GET /app/status` y ajustes por app

Sin cambios de forma en `/app/status`. En el panel de administración de cada app aparecen dos ajustes nuevos (sección «Inicio de sesión por navegador»): `browser_login_enabled` y `browser_login_redirect_path` (ver `data-model.md`).

## 5. Compatibilidad

- `POST /auth/login`, `POST /auth/logout`, `GET /me` y el resto no cambian (OA-FR-14, SC-006). Una prueba de compatibilidad fija sus respuestas antes y después.
- Una app con `browser_login_enabled = false` responde a `GET /autorizar` con la página de error y a `POST /auth/token` con `INVALID_GRANT`.

## 6. Ejemplos sintéticos (para el desarrollador de la app)

```text
GET https://backend.mardomingo.com/autorizar?response_type=code&client_id=secretario
    &redirect_uri=http%3A%2F%2F127.0.0.1%3A49731%2Fcallback&state=Zk3pQ9vL1x
    &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256
    &intent=login&device_name=Equipo%20Secretario%20A1B2

→ (navegador) http://127.0.0.1:49731/callback?code=<43 caracteres>&state=Zk3pQ9vL1x

POST /api/v1/auth/token        X-App-Id: secretario   X-App-Version: 1.4.0   X-Device-Name: Equipo Secretario A1B2
{ "grant_type": "authorization_code", "code": "<43>", "code_verifier": "<43–128>",
  "redirect_uri": "http://127.0.0.1:49731/callback" }

200 { "token": "…", "expiresAt": "2027-01-19T10:00:00.000Z", "user": { "email": "a@b.es", "roles": ["user"] }, "pendingAcceptances": [] }
400 { "error": { "code": "INVALID_GRANT", "message": "…", "requestId": "…" } }
```

(El desafío del ejemplo es el de RFC 7636, Apéndice B; los valores no son reales.)
