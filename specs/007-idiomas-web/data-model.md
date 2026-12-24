# Modelo de datos

Todas las migraciones son **aditivas** (columnas con valor por defecto o nulas, y tablas nuevas): la versión anterior de la
aplicación puede arrancar sobre la base migrada. Se generan con `drizzle-kit generate` tras actualizar la rama con `main`
(la siguiente hoy es `0025`) y se anotan en `docs/operaciones/migraciones.md`.

| Lote | Cambio                                                                                                 | Dueña      |
| ---- | ------------------------------------------------------------------------------------------------------ | ---------- |
| 4    | `user.locale` texto nulo; `user.currency` texto nulo                                                   | `accounts` |
| 5    | `apps.translations`, `app_operations.translations`, `announcements.translations` (`text` JSON, `'{}'`) | `apps`     |
| 5    | `packs.translations` (igual)                                                                           | `payments` |
| 6    | tabla `legal_translations`; `terms_acceptances.locale` texto nulo                                      | `legal`    |
| 10   | tabla `currency_rates`                                                                                 | `pricing`  |

`invitations.locale` ya existe (spec 009, por defecto `es`).

## Reglas

- `user.locale`: `null` = cuenta anterior sin determinar (correos en español). Se fija al registrarse, al aceptar una
  invitación, en el perfil o con el selector con sesión. Un inicio de sesión lo fija **solo si es `null`**, con la cookie o,
  si no, con `Accept-Language`; sin ninguna de las dos, sigue `null`.
- Con un solo idioma activo no se guarda nada en `user.locale` (ni en el alta, ni al iniciar sesión, ni al aceptar una
  invitación): nadie ha podido elegir, y así esas cuentas toman el del navegador en su primer acceso cuando haya más.
- `user.currency`: `null` = según el navegador; `'none'` = sin equivalencia; si no, código ISO 4217.
- El borrado de cuenta pone ambos a `null`; la exportación los incluye.

## `translations`

`{ "<idioma distinto de es>": { "<campo>": "texto" } }`, con `z.strictObject` por tabla; los textos vacíos no se guardan y
cada campo tiene el mismo límite de longitud que el español. Campos: apps (`name`, `description`, `postVerifyText`,
`maintenanceMessage`), operaciones (`name`, `groupLabel`), anuncios (`message`), paquetes (`name`). Una columna corrupta se
rechaza al leer, se registra y se usa el español. El fichero de importación y exportación de apps no cambia.

## `legal_translations`

`id`, `legal_document_id` (FK), `locale` (`en`), `content`, `content_hash`, `created_by`, `created_at`. Solo inserción
(triggers como los de `prompt_templates`). Índice (`legal_document_id`, `locale`, `created_at`).

## `currency_rates`

`currency` (PK), `rate_ppm` (unidades de la moneda por euro ×1.000.000, entero seguro > 0), `ecb_date` (`CivilDate`),
`fetched_at`. Se sustituye en una transacción. Equivalencia: `céntimos × rate_ppm / 1.000.000` en `BigInt`, redondeo al
decimal de la moneda solo al presentar. No se muestra si `hoy − ecb_date > 7 días`.
