# Modelo de datos: login por navegador (003)

**Dueña**: `accounts` (`src/lib/server/features/accounts/schema.ts`). Una migración: **una tabla nueva**, `oauth_authorizations`, y la **recreación de `auth_rate_limits`** para ampliar su `CHECK` (ver `docs/operaciones/migraciones.md`: orden de despliegue, consulta previa y vuelta atrás). Ningún otro dato cambia: los ajustes por app usan `app_settings` (claves nuevas, sin migración).

## Tabla `oauth_authorizations`

| Columna           | Tipo                | Nulo | Notas                                                                                                                     |
| ----------------- | ------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------- |
| `id`              | texto, PK           | no   | UUID interno de la fila (no sale del servidor)                                                                            |
| `request_hash`    | texto, único        | no   | `sha256` hexadecimal del identificador opaco de la solicitud (el valor va en la URL `/autorizar/<id>`)                    |
| `app_id`          | texto, FK `apps.id` | no   | `onDelete: restrict`                                                                                                      |
| `redirect_uri`    | texto               | no   | retorno validado y normalizado (`http://127.0.0.1:<puerto><camino>` o `[::1]`)                                            |
| `state`           | texto               | no   | tal cual lo envía el cliente (≤ 512 caracteres); se devuelve en la redirección; **nunca se registra**                     |
| `code_challenge`  | texto               | no   | 43 caracteres base64url (S256 de un verificador de 43–128)                                                                |
| `intent`          | texto (enum)        | no   | `login` \| `register`                                                                                                     |
| `device_name`     | texto               | sí   | ≤ 64 caracteres, sin verificar                                                                                            |
| `user_id`         | texto, FK `user.id` | sí   | se rellena al pulsar «Permitir»; `onDelete: cascade`                                                                      |
| `status`          | texto (enum)        | no   | `pending` \| `approved` \| `denied` \| `redeemed` \| `revoked`                                                            |
| `code_hash`       | texto, único        | sí   | `sha256` del código (solo si `approved`)                                                                                  |
| `code_expires_at` | entero (ms)         | sí   | creación del código + 60 s                                                                                                |
| `expires_at`      | entero (ms)         | no   | creación de la solicitud + 10 min                                                                                         |
| `session_id`      | texto               | sí   | sesión emitida al canjear (para revocarla si el código se reutiliza); sin FK para que borrar la sesión no cuelgue la fila |
| `created_at`      | entero (ms)         | no   |                                                                                                                           |
| `redeemed_at`     | entero (ms)         | sí   |                                                                                                                           |

Índices: `request_hash` y `code_hash` (únicos), `expires_at` (purga), `(app_id, created_at)`.

## Estados

```text
pending ──permitir──▶ approved ──canje correcto──▶ redeemed
   │                      │  └─ canje fallido (verificador, retorno) ─▶ revoked
   │                      └─ expira (60 s) ───────▶ (purga)
   ├──cancelar──▶ denied
   └──expira (10 min)──▶ (purga)
redeemed ──segundo canje──▶ revoked  (+ se borra la sesión emitida)
```

Reglas:

- Solo `pending` puede pasar a `approved`/`denied`; solo `approved` y no caducado puede canjearse; el canje y el cambio de estado van en **una transacción** (sin `await` dentro) para que dos canjes simultáneos no emitan dos sesiones.
- El canje compara `sha256(code)`, `app_id` de las cabeceras, `redirect_uri` idéntico al de la solicitud y `base64url(sha256(code_verifier)) == code_challenge` (comparación en tiempo constante).
- Purga nocturna: borra filas con `created_at` anterior a 24 h, en cualquier estado (se engancha a la tarea de retención ya existente de `accounts`).
- El borrado de cuenta (`privacy`) elimina las filas por `user_id` (cascada) y no deja datos propios.

## Ajustes por app (`app_settings`, sin migración)

| Clave                         | Tipo    | Valor por defecto | Significado                                                       |
| ----------------------------- | ------- | ----------------- | ----------------------------------------------------------------- |
| `browser_login_enabled`       | boolean | `false`           | activa el flujo para esa app                                      |
| `browser_login_redirect_path` | texto   | `/callback`       | único camino de retorno permitido (empieza por `/`, sin consulta) |

## Límites de frecuencia (tabla existente `auth_rate_limits`)

Dos ámbitos nuevos: `oauth_authorize` y `oauth_token` en `AUTH_RATE_SCOPES`. **La migración original fija un `CHECK` sobre `scope`** (`drizzle/0000_initial.sql`): SQLite no altera un `CHECK` en sitio, así que la misma migración **recrea `auth_rate_limits`** (copiar filas, borrar, renombrar) con los dos ámbitos nuevos. Es una tabla pequeña y efímera (ventanas de minutos); aun así, se documenta orden de despliegue y vuelta atrás en `docs/operaciones/migraciones.md`.

## Eventos de registro (sin datos sensibles)

`accounts.oauth.authorize_started`, `accounts.oauth.authorize_rejected` (`reason`), `accounts.oauth.approved`, `accounts.oauth.denied`, `accounts.oauth.token_issued`, `accounts.oauth.token_rejected` (`reason`), `accounts.oauth.code_replayed`. Campos permitidos: `appId`, `reason`, `requestId` (el de la petición HTTP), conteos. **Nunca**: `code`, `code_verifier`, `state`, `token`, `redirect_uri` completo (solo el puerto no es necesario; no se registra).
