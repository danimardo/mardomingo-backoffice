# Modelo de datos (spec 011)

Dos migraciones **aditivas**, con el número que toque al generarlas sobre `main` actualizado (hoy termina en 0027 y la 007 añadirá
más). Vuelta atrás: la imagen anterior ignora la columna y la tabla.

## `user.onboarding_dismissed_at` (lote 5, dueña `accounts`)

`integer` (`EpochMs`), admite nulo. Se fija una vez al cerrar la tarjeta. Sale en la exportación y se anula al anonimizar la cuenta.

## `profile_photos` (lote 6, dueña `accounts`)

| Columna      | Tipo                | Reglas                                      |
| ------------ | ------------------- | ------------------------------------------- |
| `user_id`    | text                | PK; FK a `user(id)` con `on delete cascade` |
| `image`      | blob                | no nulo; WebP generado por el servidor      |
| `byte_size`  | integer             | `CHECK` entre 1 y 204800                    |
| `updated_at` | integer (`EpochMs`) | no nulo; sirve de `ETag`                    |

El administrador puede borrar la fila (nunca insertarla ni cambiarla), con su entrada en `admin_audit` en la misma transacción.

Una por cuenta (la PK). El dato se consulta aparte: nunca viaja con la fila de `user` ni con la sesión. `user.image` (de Better Auth)
no se usa. `anonymizeUser` la borra en su misma transacción; el borrado físico de cuentas sin verificar la arrastra por la FK.

## Valores calculados (sin persistir)

- `OnboardingState` (dominio de `accounts`, puro): `{ download, appLogin, firstOperation, purchase: 'done' | 'pending' | 'unavailable' }`
  y `visible = no cerrada && algún paso distinto de 'done'`.
- Iniciales (dominio de `accounts`, puro): de la parte local del email, separada por `.`, `_`, `-` y `+`: primera letra de las dos
  primeras partes, o la primera letra si solo hay una; en mayúsculas.
