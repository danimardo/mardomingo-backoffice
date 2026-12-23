# Modelo de datos (009)

Migración `0024`: solo `CREATE TABLE` y `CREATE INDEX`. No cambia ni recrea ninguna tabla.

## `invitations` (dueña `accounts`)

| Columna            | Tipo / regla                                                                  |
| ------------------ | ----------------------------------------------------------------------------- |
| `id`               | texto, PK (`inv_…`)                                                           |
| `email`            | texto en minúsculas; nulo tras aceptar o purgar                               |
| `message`          | texto ≤ 500; nulo si no hay, tras aceptar o purgar                            |
| `locale`           | texto, `'es'` por defecto (spec 007 lo ampliará)                              |
| `token_hash`       | texto único; nulo tras aceptar, anular o purgar                               |
| `amount_micro`     | entero ≥ 0                                                                    |
| `expiry_days`      | entero 1–365; nulo = sin caducidad                                            |
| `no_daily_cap`     | booleano, falso por defecto                                                   |
| `reason`           | texto 1–500; nulo solo tras borrar la cuenta                                  |
| `revoke_reason`    | texto 1–500, nulo                                                             |
| `admin_id`         | FK `user` (restrict)                                                          |
| `status`           | `pending`, `expired`, `revoked`, `accepted`                                   |
| `send_status`      | `sending`, `sent`, `failed`                                                   |
| `send_count`       | entero ≥ 1                                                                    |
| `form_key`         | texto único (doble envío)                                                     |
| `created_at`       | ms                                                                            |
| `last_sent_at`     | ms                                                                            |
| `link_expires_at`  | ms                                                                            |
| `resolved_at`      | ms, nulo mientras está pendiente                                              |
| `user_id`          | FK `user` (restrict), solo en `accepted`                                      |

Índices: único parcial `(email) WHERE status = 'pending' AND email IS NOT NULL`; `(created_at)`; `(status, link_expires_at)`; `(user_id)`.

### Transiciones

```text
(crear) → pending
pending → accepted   (aceptar el enlace, o verificar una cuenta propia, con link_expires_at > ahora)
pending → revoked    (anular o borrar datos)
pending → expired    (vencida: al crear o reenviar a esa dirección, o en la tarea diaria)
pending → pending    (reenviar: token, link_expires_at y send_count nuevos)
expired → pending    (reenviar, solo si email no es nulo y no hay otra pendiente ni cuenta verificada)
revoked, accepted    finales
```

## `gift_buckets` (dueña `credits`)

`bucket_id` PK (FK `credit_buckets`), `invitation_id` texto **único** (sin FK: `accounts` va después en el orden), `created_at`.

## `daily_cap_exemptions` (dueña `credits`)

`user_id` PK (FK `user`), `created_at`.

## Saldo sin caducidad

`credit_buckets.expires_at = NO_EXPIRY_MS` (R-04). Constante en `credits/domain/gift.ts`.
