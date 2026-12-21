# Protecciones

|                             |                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/protecciones`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_protecciones__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-protecciones.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                                      |

## Objetivo

Gestionar el freno de coste y los límites de uso.

## Escritorio

- Fila de dos tarjetas: «Freno de coste diario» (estado) y «Facturación de Mistral» (casilla de error, motivo, confirmación, «Guardar estado»).
- Tarjeta «Límites globales» con 14 `SettingRow`.

## Móvil (390 px)

Tarjetas apiladas; filas a ancho completo.

## Contenido

- Límites: registrations_per_ip_24h, signup_attempts_per_ip_hour, login_max_failures, login_lock_minutes, login_per_ip_15min, resend_verification_per_ip_hour, password_reset_per_ip_hour, resend_verification_per_email_hour, password_reset_per_email_hour, ai_requests_per_minute, max_concurrent_transcriptions, oauth_authorize_per_ip_minute, oauth_token_failures_per_15min, global_daily_free_cost_brake_eur. **Valores en vivo.**
- «Ver vista previa» y «Guardar» por límite, como hoy.

## Componentes

`SettingRow`, `FormGrid`, `Checkbox`, `Button`.

## Estados

- Freno activo: `Banner` de aviso arriba y chip en la tarjeta (no capturado).

## Cambios respecto a hoy

- La captura actual mide 4 670 px de alto; la maqueta ronda los 1 700 px (estimación por el alto del tablero, no medida).

## Pendiente o no observado

El valor «actual» de cada límite se lee de la captura; en la web real sale de la configuración.
