# Quickstart: validar el login por navegador (003)

**Prerrequisitos**: `pnpm install`; la app de pruebas con `browser_login_enabled = true` y camino `/callback` (se siembra en las pruebas, no en producción); `APP_ENV=test` con los simuladores de captcha y email.

## 1. Cliente de pruebas

`tests/builders/desktop-client.ts` (se crea en la implementación) simula una app de escritorio: genera el verificador y el desafío S256, abre un servidor en `127.0.0.1:<puerto libre>`, lanza la autorización, sigue la página intermedia y canjea el código. Las pruebas de integración y HTTP lo usan; los E2E lo combinan con Playwright.

## 2. Comprobaciones

| Comprobación                                              | Orden                                                            | Resultado esperado                                           |
| --------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Dominio puro (retorno, PKCE, estado de la solicitud)      | `pnpm test:related src/lib/server/features/accounts`             | Pasa                                                         |
| Integración con SQLite (emisión, canje, reuso, caducidad) | `pnpm test`                                                      | Pasa; un código no se canjea dos veces ni fuera de 60 s      |
| Contrato (`/auth/token`, `INVALID_GRANT`)                 | `pnpm test:http`                                                 | Pasa; `/auth/login` y el resto, sin cambios                  |
| Flujo completo con sesión web, sin JavaScript             | `pnpm exec playwright test e2e/oauth.spec.ts --project chromium` | El navegador llega al servidor local con `code` y `state`    |
| Página intermedia en los 3 motores (D-08)                 | `pnpm test:e2e:cross-browser` (solo `oauth.spec.ts`)             | Chromium, Firefox y WebKit llegan al retorno local           |
| Accesibilidad de las páginas nuevas                       | `pnpm test:e2e:a11y`                                             | Sin infracciones serias ni críticas, claro y oscuro          |
| Registros sin secretos                                    | prueba de integración «sin secretos en logs»                     | Ninguna línea contiene código, verificador, `state` ni token |

## 3. Manual (no automatizable aquí)

- Tauri 2 en Windows y Linux: apertura del navegador, cortafuegos, puerto libre y recepción de la redirección. **No verificado**: lo prueba el equipo de Secretario AI con el entorno local (`pnpm build && node build/index.js`) o con producción cerrada (ADR 0011).
