# Inicio de sesión por el navegador (apps de escritorio)

Spec 003, ADR 0013. Flujo OAuth 2.0 de código con PKCE S256 para clientes públicos (RFC 7636, 8252 y 9700), con retorno por bucle local `127.0.0.1`. Sin secreto de cliente y sin token de refresco: la sesión es la misma que la de `POST /auth/login` (30 días deslizantes).

## Activarlo para una app

1. Panel de administración → Apps → ficha de la app → «Inicio de sesión por el navegador».
2. Marcar «Activar…», indicar el camino de retorno (vacío = `/callback`), motivo y confirmación. Queda en la auditoría (`apps.settings.update`). Se guarda en `apps.settings_overrides` (`browser_login_enabled`, `browser_login_redirect_path`).
3. Solo activarlo para apps de escritorio. Una app con el flujo desactivado (por defecto) recibe «no se puede iniciar sesión desde la app» en `/autorizar`.

## Parámetros

| Concepto                         | Valor                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------- |
| Código de autorización           | 60 s, un solo uso                                                            |
| Solicitud pendiente              | 10 min                                                                       |
| Purga                            | 24 h desde la creación, en cualquier estado (retención diaria de `accounts`) |
| `oauth_authorize_per_ip_minute`  | 20 por minuto y por IP (rango 5–200), `/admin/protecciones`                  |
| `oauth_token_failures_per_15min` | 10 canjes fallidos cada 15 min por IP y app (rango 3–50)                     |

## Qué mirar en los registros

Solo hay eventos, nunca códigos, `state`, verificadores, tokens ni retornos: `accounts.oauth.authorize_started`, `authorize_rejected` (con `reason`), `approved`, `denied`, `token_issued`, `token_rejected`, `code_replayed` y `accounts.rate_limit.exceeded` con `reason` `oauth_authorize` u `oauth_token`. Un pico de `token_rejected` con `verifier_mismatch` o de `code_replayed` indica intento de interceptación o una app mal programada.

## Si una app informa de `INVALID_GRANT`

La respuesta no distingue el motivo (a propósito). Comprobar en este orden: que canjea en menos de 60 s; que no canjea dos veces el mismo código (el segundo canje revoca la sesión del primero); que envía el mismo `redirect_uri` y el `code_verifier` que generó; que `X-App-Id` es el de la app que inició la solicitud; que la cuenta no está bloqueada ni la app deshabilitada. Pedir a la persona que repita «Iniciar sesión».

## Seguridad en pocas líneas

- El token nunca viaja por la redirección: solo `code` y `state`.
- La CSP `form-action 'self'` impide redirigir con 303 desde el formulario: tras «Permitir» se muestra una página intermedia (enlace + `<meta refresh>`) hacia el bucle local (ADR 0013).
- «Permitir» y «Cancelar» son formularios sin JavaScript sujetos a la comprobación de origen del sitio.
- Cierre de sesión, cambio de contraseña, bloqueo y borrado de la cuenta invalidan estas sesiones como cualquier otra.

## Verificación manual pendiente (propietario)

No se ha verificado en este entorno y debe probarse a mano con la app real (Tauri 2) en Windows y Linux: apertura del navegador predeterminado, puerto libre y servidor de bucle local, cortafuegos o antivirus que bloqueen `127.0.0.1`, y la página intermedia en Firefox y WebKit (solo Chromium está probado, `e2e/oauth.spec.ts`).
