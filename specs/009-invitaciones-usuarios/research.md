# Investigación y decisiones: invitaciones con saldo de regalo (009)

Decisiones tomadas sin consultar al propietario (está ausente): en cada duda, la opción más prudente y reversible.

## R-01 · Dueña de las invitaciones: `accounts`

- **Decisión**: la tabla `invitations` y sus casos de uso viven en `features/accounts/`.
- **Motivo**: aceptar crea filas en `user` y `account`, y la verificación de una cuenta (`onEmailVerified`) debe reclamar el regalo.
- **Alternativa**: funcionalidad `invitations` posterior a `accounts`. Descartada: el gancho de verificación crearía un ciclo.

## R-02 · Enlace: token propio, solo su resumen en la base

- **Decisión**: 32 bytes aleatorios en base64url; se guarda `sha256(token)`. Ruta `/invitacion?token=…`. ADR 0015.
- **Motivo**: IN-FR-014 (no recuperable). Mismo patrón que el código del ADR 0013; no es un token de sesión ni un hash de contraseña.
- **Alternativas**: tabla `verification` de Better Auth (no da un solo estado por invitación); JWT (no se puede anular sin estado).
- **Límite conocido**: la consulta va en la URL, como `/verificar` y `/recuperar/nueva`; la aplicación no la registra (registra la ruta),
  pero el registro de accesos del proxy sí podría. Se sirve con `Referrer-Policy: strict-origin` (no `no-referrer`, que deja `Origin: null` en el envío del formulario) y `Cache-Control: no-store`.

## R-03 · Alta atómica sin `signUpEmail`

- **Decisión**: fuera de la transacción, `hashPassword` de `better-auth/crypto`; dentro de una sola `BEGIN IMMEDIATE`, insertar `user`
  (verificada) y `account` (`providerId = 'credential'`, `accountId = userId`), aceptaciones, bienvenida, regalo, exención y estado de la
  invitación. Después, `auth.api.signInEmail` para escribir la cookie; si falla, se redirige a `/login` (la cuenta ya existe).
- **Motivo**: IN-FR-017 (todo o nada). `signUpEmail` es asíncrono, crea la cuenta sin verificar y queda fuera de la transacción.
- **Riesgo**: se escribe en las tablas de Better Auth. Lo cubre un test de integración que inicia sesión y recupera la contraseña con la
  cuenta creada así.

## R-04 · Saldo «sin caducidad»: instante centinela

- **Decisión**: la bolsa gratuita sin caducidad guarda `expires_at = NO_EXPIRY_MS` (`9999-12-31T00:00:00Z`). Las lecturas lo presentan
  como «sin caducidad» (`null`).
- **Motivo**: el `CHECK` `credit_buckets_free_has_expiry` exige fecha; quitarlo obliga a recrear una tabla de dinero referenciada por el
  ledger (no es aditivo). El centinela ya cumple IN-FR-020: se consume después del gratuito que caduca y antes del comprado, y ni caduca
  ni recibe aviso.
- **Riesgo**: una lectura que olvide traducirlo mostraría el año 9999; una imagen anterior lo mostrará. Las lecturas afectadas son
  `bucketsOf`, `nextFreeExpiry` y la ficha de administración (`admin-buckets.ts`), con un test cada una.

## R-05 · Identificar el regalo sin tocar los `CHECK` del ledger

- **Decisión**: bolsa `free` con `source = 'adjustment'` y movimiento `adjustment` (con el administrador que invitó y su motivo), más una
  fila en la tabla nueva `gift_buckets` (dueña `credits`), con `invitation_id` **único**. Las lecturas presentan `gift` («saldo de regalo»).
- **Motivo**: un tipo `gift` obliga a recrear `credit_movements` (con sus _triggers_). El índice único da la idempotencia del dinero en la
  base de datos (principio I), además del estado de la invitación.

## R-06 · Exención del tope diario

- **Decisión**: tabla nueva `daily_cap_exemptions (user_id)` en `credits`; `dailyCapVerdict` recibe `exempt`. No toca
  `has_real_purchase` (IN-FR-021) ni el freno global.
- **Alternativa**: columna en `user_balances` (su `CHECK` booleano invita a recrear la tabla). Descartada.

## R-07 · Límite por IP del enlace

- **Decisión**: ámbito `signup` de `auth_rate_limits` con prefijo de clave `invite:` y el valor de `signup_attempts_per_ip_hour`. Cuentan los
  envíos del formulario y las aperturas con un enlace no válido. No usa el hueco de altas (`registrations_per_ip_24h`) y la cuenta se crea con
  `signup_ip` nulo (IN-FR-016).
- **Motivo**: un ámbito o un ajuste nuevo obliga a recrear la tabla (como en 0022) o a sembrar una clave más.

## R-08 · Estados

- Guardados: `pending`, `expired`, `revoked`, `accepted`. Envío aparte: `sending`, `sent`, `failed`.
- «caducada» = `expired`, o `pending` con `link_expires_at <= ahora`. «envío fallido» = `pending` vigente con envío distinto de `sent`.
- Índice único parcial sobre `email` con `status = 'pending'`. Al invitar o reenviar, la pendiente vencida de esa dirección pasa antes a
  `expired` en la misma transacción.
- Plazos (7 días de enlace, 30 de retención, 60 s entre reenvíos): constantes del dominio, fijadas por la especificación.

## R-09 · Envío, reintento y doble clic

- El formulario de confirmación lleva una clave única (`form_key`): repetirlo devuelve la misma invitación y no envía.
- El correo se envía fuera de la transacción. Cada envío genera **token nuevo** y clave de idempotencia `invitation-<id>-<n>`; reintentar es
  reenviar. No se puede repetir el mismo correo porque el token no se guarda.
- Si el proveedor aceptó el correo pero se perdió la respuesta, al reintentar el primer enlace deja de valer. Aceptado: nunca abona dos veces.

## R-10 · Cuenta sin verificar con el mismo correo

- Al aceptar, se borra la cuenta sin verificar (como `purgeUnverified`) y se crea la nueva en la misma transacción (lo fija la spec). Solo si
  `email_verified = false` y no está borrada; si el borrado falla por una clave foránea, no se crea nada.
- Si ya hay una cuenta verificada (registro propio o cambio de email posteriores a la invitación), se conserva y se le aplica R-11.
  Si está bloqueada, el enlace se trata como no válido y nada cambia.

## R-11 · Aceptar con una cuenta verificada ya existente (IN-FR-030)

- En la misma transacción: nueva contraseña (`hashPassword`) en su fila de `account`, borrado de todas sus filas de `session`,
  aceptaciones, regalo, exención e invitación `accepted`. No se repite la bienvenida ni se tocan su saldo ni sus datos.
- Quien se hubiera adelantado a registrar la dirección pierde la contraseña y las sesiones.
- `onEmailVerified` no interviene: verificar una cuenta nunca abona el regalo.

## R-12 · Importes y fechas

- Créditos enteros de 0 a 100.000 (`MAX_ADJUSTMENT_CREDITS`); euros con `eurCentsOfCredits`. Con importe 0 no hay bolsa ni movimiento.
- Caducidad: fin del día de Madrid `N` días después de aceptar (`madridMidnight(addDays(hoy, N + 1))`).

## R-13 · Privacidad

- Al aceptar se anulan `email`, `message` y `token_hash`. A los 30 días de caducar o anular, igual, en la tarea `retention`.
- El motivo no admite direcciones de correo (llega a la auditoría, que no guarda correos).
- Borrar la cuenta anula además `reason` de su invitación; la exportación incluye fechas, importe y caducidad.

## R-14 · Numeración

`BE-FR-108` a `112` (005 usa 101–104, 008 usa 105–107; 007 aún no numera y tomará los siguientes). Migración `0024`. ADR `0015`.
