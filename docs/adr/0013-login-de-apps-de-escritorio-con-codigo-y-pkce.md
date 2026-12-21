# 0013 — Inicio de sesión de apps de escritorio con código de autorización y PKCE

- **Estado:** Aceptado (2026-12-20). Propuesto el mismo día; el propietario lo aprobó el 2026-12-20 con la página intermedia de retorno (sin ampliar `form-action`). Su implementación sigue en `specs/003-login-navegador-secretario/`.

## Contexto

Secretario AI (Tauri 2, Windows y Linux) y las futuras apps de escritorio inician sesión hoy con `POST /auth/login` (email y contraseña tecleados dentro de la app). El desarrollador de Secretario pide que la persona se identifique o se registre en su navegador y vuelva a la app con la sesión iniciada, sin que la app vea la contraseña ni distribuya secretos. El modelo de sesión actual es un token opaco ligado a la app, con caducidad deslizante de 30 días (ADR 0004).

## Decisión

1. **Código de autorización con PKCE (S256) y retorno por loopback** (RFC 7636, RFC 8252), con cliente público: nuevas rutas web `GET /autorizar` y `/autorizar/<id>`, y `POST /api/v1/auth/token` para el canje. Sin `client_secret`.
2. **El token solo se entrega en el canje**, nunca en la redirección. La sesión emitida es la ya existente (misma emisión que `POST /auth/login`), con `POST /auth/logout`, caducidad deslizante y revocación sin cambios.
3. **Una tabla nueva `oauth_authorizations`** (dueña: `accounts`) con solo resúmenes SHA-256 del identificador de solicitud y del código; vida del código 60 s, de la solicitud 10 min; purga a las 24 h. Se recrea `auth_rate_limits` para añadir dos ámbitos al `CHECK`.
4. **Ajuste por app, desactivado por defecto** (`browser_login_enabled`, `browser_login_redirect_path`), en `app_settings`.
5. **Confirmación siempre explícita**, aunque haya sesión web, con nombre de app y nombre de equipo «sin verificar».
6. **Retorno exacto**: `http`, `127.0.0.1` o `[::1]`, puerto 1024–65535, camino registrado; sin redirección ante un retorno inválido.
7. **Retorno desde la página intermedia** (enlace y `meta refresh`), no con 303 desde el formulario, porque la CSP global mantiene `form-action 'self'`. Si la prueba real falla, plan B: ampliar `form-action` solo en esas rutas.
8. **Sin token de refresco**: la renovación es la caducidad deslizante; al caducar, la app repite el flujo.
9. Nuevo código de error `INVALID_GRANT` (mensaje único para todas las causas).

## Alternativas consideradas

- **Flujo de dispositivo**: no necesita puerto local, pero obliga a copiar un código; fuera de alcance por decisión del propietario.
- **Esquema propio `secretario://`**: lo puede interceptar otra app y requiere registro por sistema operativo; fuera de alcance.
- **Token de refresco**: una credencial de larga vida más que custodiar y rotar sin necesidad hoy.
- **Funcionalidad nueva `oauth` posterior a `accounts`**: duplica el alta de sesión y abre una API interna extra.
- **JWT firmado sin estado**: no permite invalidar tras un solo uso.
- **Ampliar `form-action` globalmente**: relaja una defensa de toda la web por una sola ruta.

## Consecuencias

- Una migración (tabla nueva y recreación de `auth_rate_limits`) y un ajuste de despliegue por app.
- Superficie nueva con riesgos propios (redirector abierto, reuso de código, login CSRF): cubiertos por validación exacta, un solo uso, PKCE, `state` y confirmación.
- **Verificación pendiente, no resuelta por este ADR**: el comportamiento de la página intermedia en Chromium, Firefox y WebKit; la recepción de la redirección en Tauri 2 (Windows y Linux).
- Compatibilidad: `POST /auth/login` y el resto de `/api/v1` no cambian.
