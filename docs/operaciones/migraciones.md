# Migraciones: orden de despliegue y vuelta atrás

Las migraciones de `drizzle/` se aplican solas al arrancar la imagen (`src/hooks.server.ts`, `migrateDatabase`), después de
copiar la base en `pre-migrate/<versión>.db` junto a `DATABASE_PATH` (se conservan las 3 últimas). Una migración ya aplicada no
se vuelve a ejecutar, y una imagen anterior no deshace las posteriores: arranca con el esquema y los datos tal como estén. Por
eso, antes de volver a una imagen anterior, hay que comprobar en este fichero si alguna migración posterior deja datos que esa
imagen no sabe leer.

Probar cada migración en staging antes de producción (constitución, «Datos y almacenamiento»).

Simulacro local de 0017–0020 (2026-11-18, simulacro local, no staging): base migrada hasta 0016 con el journal recortado,
sembrada con el _seed_ y con filas de las tablas afectadas, y migrada con `migrateDatabase` (la función del arranque): aplicó
las 4 pendientes en 34 ms y dejó `pre-migrate/<versión>.db` con 17 migraciones y los datos de antes. Lo verificado de cada
migración va en su sección; nada de esto sustituye la prueba en staging.

## Cómo ejecutar una consulta en el contenedor

La imagen no trae el cliente `sqlite3`. Desde la terminal del contenedor en Coolify, con `better-sqlite3` de la propia
aplicación (directorio `/app`):

```sh
node -e "const db = require('better-sqlite3')(process.env.DATABASE_PATH); console.log(db.prepare(process.argv[1]).all())" "SELECT 1"
```

Para una sentencia que modifica datos, `.run()` en lugar de `.all()`. Antes de modificar nada, hacer una copia de la base
(`restauracion.md`).

`prepare` admite **una sola sentencia**: dos sentencias en la misma cadena fallan con `The supplied SQL string contains more
than one statement`, y se ejecutan con un comando cada una. Tampoco sirve para pasar un fichero de `drizzle/`: su texto empieza
por un comentario `--` y `node` lo toma como una opción (`node: bad option: -- …`). Para volver a ejecutar a mano una migración
(que puede tener varias sentencias), se lee el fichero con `exec`:

```sh
node -e "const db = require('better-sqlite3')(process.env.DATABASE_PATH); db.exec(require('node:fs').readFileSync(process.argv[1], 'utf8')); console.log('ok')" drizzle/<migración>.sql
```

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)**: los dos comandos, ejecutados desde la raíz
> del repositorio en Windows (Node 24.22.2, `better-sqlite3` del proyecto) contra copias de una base migrada en el
> _scratchpad_. **No verificado en el contenedor.**

## Claves nuevas de `settings` y vuelta a una imagen anterior (C-60)

El _seed_ de cada arranque inserta las claves de `settings` que falten. Hasta la corrección de C-60 (T451, 2026-11-18),
`readSettings` trataba una clave que no conoce como dato corrupto: una imagen **anterior a esa corrección** a la que se vuelve
no sabe leer las claves que haya sembrado una imagen posterior, y fallan todas las lecturas de parámetros globales (es el
mismo motivo por el que existe la 0020).

Desde T451, `readSettings` omite una clave desconocida, sin tocar la fila, y avisa con `apps.settings.unknown_key` (nivel
`warn`, con el nombre de la clave y sin el valor, una vez por clave y proceso). Volver a una imagen que **incluya** T451 ya no
necesita el paso manual de esta sección: basta con revisar en los registros los avisos `apps.settings.unknown_key`, que
listan las claves que esa imagen ignora (sus valores se conservan y la imagen nueva los vuelve a usar al regresar). Una clave
conocida con un valor no válido sigue siendo corrupción.

El paso manual **sigue haciendo falta** para volver a una imagen anterior a T451, y en particular a la de `staging` del
2026-11-17 (PR #48) o a cualquiera anterior: no conocen `signup_attempts_per_ip_hour`, `resend_verification_per_email_hour`
ni `password_reset_per_email_hour` (C-34 y C-36, T426 y T428), que siembra la imagen siguiente sin migración.

Antes de desplegar una imagen anterior a T451 y a esas claves, con la imagen actual todavía en marcha:

1. Anotar sus valores, por si el administrador los había cambiado:

   ```sql
   SELECT key, value FROM settings WHERE key IN ('signup_attempts_per_ip_hour', 'resend_verification_per_email_hour', 'password_reset_per_email_hour');
   ```

2. Borrarlas (tras copiar la base):

   ```sql
   DELETE FROM settings WHERE key IN ('signup_attempts_per_ip_hour', 'resend_verification_per_email_hour', 'password_reset_per_email_hour');
   ```

Al volver a la imagen actual, su _seed_ las inserta de nuevo con los valores por defecto; si se habían cambiado, reponerlos
desde el panel.

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)**, emulando la lectura de la imagen anterior con
> los esquemas Zod de `settings` de `origin/staging` extraídos de git (no se arrancó la imagen): tras migrar y sembrar con la
> imagen actual, las tres claves dan error; tras el paso 2, las 45 filas son válidas; al volver, el _seed_ las inserta (`3`,
> `3` y `10`) y las lecturas funcionan.
>
> **T451 (2026-11-18)**: comprobado con el test de integración `apps/settings-unknown-key.int.test.ts` (una fila
> `zzz_future_key` no impide leer los parámetros y emite el aviso una sola vez, sin el valor), no con una vuelta atrás real.
> **No ensayado en staging** con dos imágenes que incluyan T451.

## 0017 · `prompts` de Secretario como categoría personal (T397, C-05; T399, C-07)

- **Qué hace**: `0017_secretario_prompts_personal.sql` añade `personal: true` a `categories.prompts` del `sync_schema` de
  `secretario`, solo si `prompts` sigue en `block` y no tiene la clave (un esquema cambiado por el administrador no se toca).
- **Orden de despliegue**: después de la imagen del PR #47 (D14), que es la primera que acepta la clave `personal`. El PR #47
  ya está fusionado; T397 va en un despliegue **posterior**, nunca en el mismo.
- **Volver a una imagen anterior al PR #47**: esa imagen valida `sync_schema` con un esquema estricto sin `personal` y trata la
  fila como corrupta: fallarían la lectura de la app en el panel y las peticiones con `X-App-Id: secretario` (confirmado por
  lectura del código; el alcance exacto no se ha probado). Antes de desplegar la
  imagen anterior, con la imagen actual todavía en marcha:

  1. Listar las categorías marcadas como personales (en cualquier app, porque el administrador también puede marcarlas):

     ```sql
     SELECT a.slug, c.key AS category
     FROM apps a, json_each(a.sync_schema, '$.categories') c
     WHERE json_extract(c.value, '$.personal') IS NOT NULL;
     ```

  2. Quitar la clave de `prompts` de `secretario` (la que pone la migración 0017):

     ```sql
     UPDATE apps
     SET sync_schema = json_remove(sync_schema, '$.categories.prompts.personal'),
         updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
     WHERE slug = 'secretario'
       AND json_extract(sync_schema, '$.categories.prompts.personal') IS NOT NULL;
     ```

     Si el paso 1 lista otras filas, repetir la sentencia con su `slug` y su categoría en la ruta
     (`'$.categories.<categoría>.personal'`, también en el `WHERE`).

  3. Repetir el paso 1: no debe devolver ninguna fila. Desplegar la imagen anterior y comprobar `GET /api/v1/health` y una
     petición con `X-App-Id: secretario`.

- **Al volver a la imagen actual**: la migración 0017 consta como aplicada y no se repite. Ejecutar a mano
  `drizzle/0017_secretario_prompts_personal.sql` con el comando de `exec` de «Cómo ejecutar una consulta en el contenedor»
  (con `prepare` no funciona: el fichero empieza por un comentario) para recuperar el aviso de W43, y marcar de nuevo en el
  panel las demás categorías que se hayan desmarcado en el paso 2.
- Una imagen anterior al PR #47 tampoco conoce las claves de `settings` sembradas después: ver «Claves nuevas de `settings` y
  vuelta a una imagen anterior (C-60)».

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)** sobre una base migrada hasta 0016 con
> `secretario` sin `personal` y una segunda app con una categoría personal marcada por el administrador: la 0017 marca
> `prompts` y cambia `updated_at`, y no toca la otra app. Con la imagen actual en marcha, el paso 1 lista las dos filas, el
> paso 2 (y su repetición con el `slug` y la categoría de la otra app) cambia una fila cada uno y el paso 3 no devuelve nada; el
> `sync_schema` de `secretario` queda idéntico al de antes de la 0017. La lectura de la imagen anterior al PR #47 se ha
> **emulado** con su `SyncSchema` extraído de git (`7cf96d8^`): rechaza las dos filas con `personal` y acepta las dos tras el
> paso 2. Al volver, el fichero de la 0017 con `exec` marca de nuevo `prompts`. **No ensayado en staging** ni con la imagen
> anterior arrancada (`GET /api/v1/health` y una petición con `X-App-Id: secretario` siguen sin comprobar).

## 0018 · Importe y total en `refund_keys` (T405, C-13)

- **Qué hace**: `0018_refund_keys_importes.sql` recrea `refund_keys` con dos columnas nuevas, `amount_eur_cents` y
  `refunded_after_eur_cents`, nulas en las claves que ya existían, y con sus `CHECK` (las dos a la vez, no negativas y el total
  no menor que el importe). El reenvío de una clave antigua no reintenta su rectificativa (`pagos.md`).
- **Volver a una imagen anterior**: compatible sin cambios en `refund_keys`. La imagen anterior no lee ni escribe las columnas
  nuevas, y las claves que inserte quedan con ambas nulas, que los `CHECK` admiten. Las claves de `settings` sembradas por la
  imagen nueva sí exigen un paso previo (C-60, sección anterior).

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)** con tres claves antiguas (`applied`,
> `applied` y `claimed`) de dos compras: tras migrar conservan `key`, `payment_id`, `status`, `created_at` y el orden de
> `rowid`, con las dos columnas nuevas nulas; están el índice `refund_keys_payment_idx`, `PRAGMA foreign_key_check` vacío e
> `integrity_check` `ok`. Una alta y un paso a `applied` con las columnas de la imagen anterior funcionan (ambas nulas); una
> sola columna, un importe negativo o un total menor que el importe fallan con su `CHECK`, y una compra inexistente, con la
> clave foránea.

## 0019 · `sync_documents` rechaza las cuentas borradas (T435, C-43)

- **Qué hace**: `0019_sync_documents_cuenta_borrada.sql` crea dos _triggers_, `sync_documents_deleted_user_no_insert` y
  `sync_documents_deleted_user_no_update`, que abortan (`sync_documents_user_deleted`) un `INSERT` o `UPDATE` de
  `sync_documents` si la cuenta de `user_id` tiene `deleted_at` no nulo (borrada y anonimizada). No toca datos: el borrado
  de la cuenta ya eliminaba sus documentos, y el `DELETE` sigue permitido.
- **Antes de desplegar** (opcional, solo lectura): comprobar que no quedan documentos de cuentas borradas, que la carrera de
  C-43 podría haber dejado. Debe devolver 0; si no, borrarlos es lo que habría hecho el borrado de la cuenta (BE-FR-07 CA1):

  ```sql
  SELECT count(*) FROM sync_documents d JOIN user u ON u.id = d.user_id WHERE u.deleted_at IS NOT NULL;
  -- Solo si la consulta anterior no da 0, y tras copiar la base (restauracion.md):
  DELETE FROM sync_documents WHERE user_id IN (SELECT id FROM user WHERE deleted_at IS NOT NULL);
  ```

  Un documento así que quede no rompe la migración, pero los _triggers_ impiden actualizarlo (la limpieza de marcas de
  borrado los omite).

- **Volver a una imagen anterior**: compatible sin cambios en `sync_documents` (las claves de `settings`, C-60, sí exigen un
  paso previo). Los _triggers_ se quedan (una migración aplicada no se deshace) y la imagen anterior, al chocar con ellos en
  la carrera de C-43, responde `500` en lugar de `401`, sin guardar nada. Si hiciera falta quitarlos, una sentencia por
  comando (`prepare` no admite las dos juntas):

  ```sql
  DROP TRIGGER sync_documents_deleted_user_no_insert;
  ```

  ```sql
  DROP TRIGGER sync_documents_deleted_user_no_update;
  ```

  Al volver a la imagen actual no se recrean solos: ejecutar `drizzle/0019_sync_documents_cuenta_borrada.sql` con el comando de
  `exec` (no es idempotente: si los _triggers_ ya existen, falla con `trigger … already exists` sin cambiar nada) y repetir la
  consulta previa, porque sin los _triggers_ la imagen anterior puede haber guardado documentos de cuentas borradas.

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)**: la consulta previa devolvió `1` con un
> documento sembrado de una cuenta borrada; la migración se aplica igual y los dos _triggers_ existen. Con ellos, un `INSERT`
> para una cuenta borrada, un `UPDATE` de su documento y el de una cuenta borrada después de migrar fallan con
> `SQLITE_CONSTRAINT_TRIGGER` (`sync_documents_user_deleted`); en cuentas vivas, `INSERT` y `UPDATE` funcionan, y el `DELETE`
> documentado borra los documentos de cuentas borradas (la consulta vuelve a `0`). Los dos `DROP TRIGGER`, uno por comando,
> los quitan, y entonces un `INSERT` para una cuenta borrada se guarda; el fichero de la 0019 con `exec` los recrea. El
> `DROP TRIGGER` con las dos sentencias en un mismo comando falla. **No ensayado en staging.**

## 0020 · Retirada de `settings.fx_usd_eur` (T447, C-56)

- **Qué hace**: `0020_settings_sin_fx_usd_eur.sql` borra la fila `fx_usd_eur` de `settings`. Desde C-49 (T440) nadie la
  leía: el tipo USD→EUR sale de `fx_rates` y, sin filas, de `DEFAULT_FX_USD_EUR_PPM` (920.000). No toca el esquema y no
  falla si la fila no existe.
- **Por qué no puede quedarse**: la imagen nueva ya no conoce la clave. Sin T451 (C-60), `readSettings` trataba una clave
  desconocida como dato corrupto, con lo que fallarían todas las lecturas de parámetros globales; desde T451 la omitiría con
  un aviso, pero se borra igual para no dejar filas huérfanas. La migración se aplica al arrancar, antes del _seed_ y de
  atender peticiones, así que con el orden normal no hay ventana. Además, el _seed_ de la imagen nueva borra la clave en cada
  arranque (`RETIRED_SETTING_KEYS`), para el caso de la vuelta atrás.
- **Antes de desplegar** (opcional, solo lectura): ver el valor que se va a borrar, por si hace falta reponerlo:

  ```sql
  SELECT key, value, updated_at FROM settings WHERE key = 'fx_usd_eur';
  ```

  Si el valor no es el sembrado (`920000`), anotarlo: no lo lee nadie, pero es el que habría que reponer al volver atrás.

- **Volver a una imagen anterior**: compatible sin cambios. La imagen anterior siembra de nuevo `fx_usd_eur` al arrancar
  (`INSERT … ON CONFLICT DO NOTHING`) con su valor por defecto, y no la lee para cobrar ni para el freno. Si se quiere el
  valor anotado antes de desplegar, con la imagen anterior ya en marcha:

  ```sql
  UPDATE settings SET value = '<valor anotado>' WHERE key = 'fx_usd_eur';
  ```

- **Al volver a la imagen actual**: la migración 0020 consta como aplicada y no se repite, pero el _seed_ borra la fila
  resembrada al arrancar, antes de que nadie lea los parámetros. No hay que hacer nada a mano. (Con T451, aunque se leyera
  antes del _seed_, la fila solo daría el aviso `apps.settings.unknown_key`.)
- La imagen anterior a 0020 (y la de `staging` del 2026-11-17) no conoce las claves de `settings` sembradas por la imagen
  nueva: antes de volver a ella, ver «Claves nuevas de `settings` y vuelta a una imagen anterior (C-60)». Sin ese paso, la
  vuelta atrás de la 0020 **no** es compatible.

> **Verificado en el simulacro local (2026-11-18, simulacro local, no staging)**, con `fx_usd_eur` a `935000` antes de
> migrar: la consulta previa la muestra; tras migrar no está (47 filas). La resiembra de la imagen anterior se **emuló** con
> el `INSERT … ON CONFLICT DO NOTHING` de `920000` (no se arrancó la imagen) y el `UPDATE` documentado repuso `935000`. Al
> volver, `migrateDatabase` no aplica nada (0 pendientes), las lecturas de parámetros fallan antes del _seed_
> (`INTERNAL_ERROR`, la clave desconocida) y funcionan después: el _seed_ borra la fila. **No ensayado en staging.**

## 0021 · Voz de LexVox: operaciones `speech` y proveedores `gemini` y `openai` (spec 002, fase 3; T038)

Recrea `app_operations` (nuevo valor `speech` en `kind`, columna `speech_config` y su `CHECK` de coherencia con el tipo) y
`ai_operations` (nuevos valores `gemini` y `openai` en `provider`, columna `characters`), porque SQLite no altera un `CHECK`. Las
filas existentes se copian tal cual; las columnas nuevas quedan en `NULL`. Ningún dato cambia.

- **Orden de despliegue**: sin requisitos. La migración se aplica sola al arrancar, tras la copia en `pre-migrate/`.
- **Claves foráneas**: el migrador de drizzle corre dentro de una transacción, donde `PRAGMA foreign_keys=OFF` no tiene efecto, y con
  las claves activas no se puede borrar `app_operations` si hay operaciones de IA que la referencian (`ON DELETE restrict`).
  `migrateDatabase` aplica ahora las migraciones con las claves desactivadas, ejecuta `PRAGMA foreign_key_check` al terminar (si
  queda una fila rota, lanza) y las reactiva. La prueba de integración parte de una base en 0020 con una operación y una operación
  de IA y comprueba que se conservan y que no queda ninguna clave rota.
- **Consulta previa** (opcional, solo lectura): cuántas filas se recrean.

  ```sql
  SELECT (SELECT COUNT(*) FROM app_operations) AS operaciones, (SELECT COUNT(*) FROM ai_operations) AS consumos;
  ```

- **Volver a una imagen anterior**: la imagen anterior arranca con el esquema nuevo (los `CHECK` más amplios no estorban a lo que
  ella escribe). Si ya se creó alguna operación `speech` o se cobró alguna con `gemini`/`openai`, la imagen anterior **no sabe
  leerlas**: `app_operations.kind` o `ai_operations.provider` fuera de su enumeración harían fallar la lectura de esa fila.
  Antes de volver, desactivar las operaciones de voz y, si hay consumos de voz, tener en cuenta que el panel de esa imagen no
  los mostrará bien. Con un despliegue sin operaciones de voz creadas (el caso de la puesta en producción inicial) la vuelta
  atrás es compatible.
- **Claves nuevas de `settings`**: `provider_fee_pct_gemini`, `provider_fee_pct_openai`, `tts_gemini_price_per_1k_chars_usd` y
  `tts_openai_price_per_1k_chars_usd` (51 en total). Ver «Claves nuevas de `settings` y vuelta a una imagen anterior (C-60)».
  Las tarifas de voz de partida son **valores sin verificar** con la tarifa vigente de cada proveedor: revisarlas en Economía.

## 0022 · Login de apps de escritorio por el navegador: `oauth_authorizations` y ámbitos de `auth_rate_limits` (spec 003, T008)

Crea la tabla `oauth_authorizations` (solicitudes de autorización y códigos de un solo uso; solo guarda `sha256` del identificador de
la solicitud y del código) y **recrea `auth_rate_limits`** para ampliar su `CHECK` de `scope` con `oauth_authorize` y `oauth_token`
(SQLite no altera un `CHECK`). Las filas de `auth_rate_limits` se copian tal cual. No toca ninguna otra tabla.

- **Orden de despliegue**: sin requisitos. La migración se aplica sola al arrancar, tras la copia en `pre-migrate/`. El flujo
  nuevo **no se activa solo**: `browser_login_enabled` es `false` en todas las apps hasta que la administración lo activa en la
  ficha de la app (`docs/operaciones/login-navegador.md`). Activar solo después de las pruebas de seguridad (T029–T034) y de la
  verificación manual con Tauri 2.
- **Claves foráneas**: `oauth_authorizations` referencia `apps` (`restrict`) y `user` (`cascade`); la recreación de
  `auth_rate_limits` no tiene tablas hijas. `migrateDatabase` aplica las migraciones con las claves desactivadas y comprueba
  `foreign_key_check` al terminar (ver 0021). La prueba de integración parte de una base en 0021 con contadores y comprueba que se
  conservan y que los dos ámbitos nuevos se admiten.
- **Consulta previa** (opcional, solo lectura): cuántas filas se recrean. Son contadores de ventanas de minutos; perderlos no tiene
  efecto, solo reinicia los límites.

  ```sql
  SELECT COUNT(*) AS contadores FROM auth_rate_limits;
  ```

- **Volver a una imagen anterior**: la imagen anterior arranca con el esquema nuevo. Las filas de `auth_rate_limits` con
  `oauth_authorize` u `oauth_token` **no caben en el `CHECK` de la tabla antigua**, pero la imagen anterior no las lee ni las
  escribe, así que no estorban; la purga de contadores antiguos borra por antigüedad y las elimina. La tabla `oauth_authorizations`
  queda sin uso (se purga a las 24 h desde la imagen nueva; con la anterior, se puede borrar con
  `DELETE FROM oauth_authorizations`). Las sesiones ya emitidas por navegador son sesiones de app normales y siguen valiendo.
- **Claves nuevas de `settings`**: `oauth_authorize_per_ip_minute` (20) y `oauth_token_failures_per_15min` (10); 53 en total. Ver
  «Claves nuevas de `settings` y vuelta a una imagen anterior (C-60)». Los ajustes por app `browser_login_enabled` y
  `browser_login_redirect_path` viven en `apps.settings_overrides` (JSON existente, sin migración).

## 0023 · Límite de cargo por petición: `ai_operations.limit_absorbed_micro` (spec 008)

Añade una columna (entero, 0 por defecto, con `CHECK >= 0`) con lo que supera el máximo de cargo de una petición y asume el
propietario. **Solo aditiva**: un `ADD COLUMN`, sin recrear la tabla y sin cambiar ninguna fila.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo; no lee ni escribe la columna (queda en 0 en lo que ella cree).
  Las filas con recorte conservan su valor, pero el panel de esa imagen no lo muestra. Las filas rechazadas con
  `CHARGE_LIMIT_EXCEEDED` son texto en `error_code` y no estorban. La imagen anterior no aplica el límite ni publica el indicador:
  las apps que lo respetan dejan de enviarlo (en transcripción, una que lo envíe igualmente se cobra sin límite).
- Si otra rama integrada antes ha usado el número 0023, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0024 · Invitaciones con saldo de regalo: `invitations`, `gift_buckets`, `daily_cap_exemptions` (spec 009)

Crea tres tablas y sus índices. **Solo aditiva**: no altera ni recrea ninguna tabla existente y no cambia ninguna fila.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`. No hace falta ningún ajuste
  nuevo: el límite de intentos del enlace usa `signup_attempts_per_ip_hour` con un contador propio.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo y no lee las tablas. Las cuentas creadas por invitación son
  cuentas normales y siguen entrando. Dos efectos visibles en la imagen anterior:
  - El saldo de regalo «sin caducidad» se guarda con caducidad en el año 9999: la imagen anterior muestra esa fecha y llama a su
    movimiento «ajuste». El saldo se consume igual.
  - La exención «sin tope diario» se ignora: esas cuentas vuelven a tener el tope de las cuentas sin compras.
  - La imagen anterior no purga las invitaciones: el correo de las anuladas o caducadas queda hasta volver a la imagen nueva.
- Si otra rama integrada antes ha usado el número 0024, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0025 · Idioma y moneda de la cuenta: `user.locale`, `user.currency` (spec 007)

Añade dos columnas de texto nulas a `user`. **Solo aditiva**: dos `ADD COLUMN`, sin recrear la tabla y sin cambiar ninguna fila.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`. No hace falta ningún ajuste.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo; no lee ni escribe las columnas. Las cuentas borradas con esa
  imagen conservan su `locale` y `currency`; al volver a la nueva, se limpian con
  `UPDATE user SET locale = NULL, currency = NULL WHERE deleted_at IS NOT NULL`.
- Mientras solo haya un idioma activo, `locale` se queda a `NULL` en todas las cuentas (no hay nada que elegir) y los correos
  salen en español, como hasta ahora.
- Si otra rama integrada antes ha usado el número 0025, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0026 · Contenido por idioma: `translations` en `apps`, `app_operations`, `announcements` y `packs` (spec 007)

Añade a cada tabla la columna de texto `translations` (JSON, `'{}'` por defecto) con su restricción `json_valid`. **Solo aditiva**:
cuatro `ADD COLUMN`, sin recrear ninguna tabla y sin cambiar ninguna fila. drizzle-kit propone recrear las tablas para añadir la
restricción; la migración está editada a mano para añadirla en el propio `ADD COLUMN`.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`. No hace falta ningún ajuste.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo; no lee la columna y las filas que cree quedan con `'{}'`. Lo que se
  hubiera traducido se conserva para cuando vuelva la imagen nueva.
- Si otra rama integrada antes ha usado el número 0026, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0027 · Legales en inglés: `legal_translations` y `terms_acceptances.locale` (spec 007)

Crea la tabla `legal_translations` (solo inserción, con sus dos triggers) y añade a `terms_acceptances` la columna `locale`, nula.
**Solo aditiva**: no recrea ninguna tabla ni cambia ninguna fila. La migración no publica ni siembra ningún texto en inglés.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo; ignora la tabla y la columna, y las aceptaciones que registre
  quedan sin idioma.
- Los triggers impiden corregir o borrar una traducción publicada: para corregirla se publica otra, y vale la última.

## 0028 · Tipos orientativos: tabla `currency_rates` (spec 007)

Crea la tabla `currency_rates` (tipo de referencia del BCE por moneda, para la equivalencia orientativa). **Solo aditiva**: no
toca ninguna tabla ni fila existente. No interviene en ningún cobro.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`. La tabla nace vacía y la
  rellena la tarea `currency-rates-ecb` al arrancar y cada día a las 16:35 (Europe/Madrid); mientras está vacía solo se ven euros.
  El servidor necesita salida HTTPS a `data-api.ecb.europa.eu`, la misma que ya usa el tipo USD/EUR.
- **Antes de publicar**: la ampliación de la política de cookies con `mm_currency` (borrador en `docs/legal/borradores/`).
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo e ignora la tabla.
- Si otra rama integrada antes ha usado el número 0028, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0029 · Primeros pasos: `user.onboarding_dismissed_at` (spec 011)

Añade a `user` la columna `onboarding_dismissed_at`, nula. **Solo aditiva**: un `ADD COLUMN`, sin tocar filas.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`.
- **Consulta previa**: no hace falta. Las cuentas anteriores verán la tarjeta si les falta algún paso.
- **Volver a una imagen anterior**: arranca con el esquema nuevo e ignora la columna.
- Si otra rama integrada antes ha usado el número 0029, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0030 · Foto de perfil: `profile_photos` y `user.photo_removed_by_admin_at` (spec 011)

Crea la tabla `profile_photos` (una fila por cuenta, FK a `user` con borrado en cascada) y añade a `user` la columna
`photo_removed_by_admin_at`, nula. **Solo aditiva**: un `CREATE TABLE` y un `ADD COLUMN`, sin tocar filas.

- **Orden de despliegue**: antes de desplegar, la política de privacidad que menciona la foto debe estar publicada
  (`specs/011-ayudas-guia-foto/contracts/privacidad-borrador.md`). La migración se aplica sola al arrancar, tras la copia en
  `pre-migrate/`.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo e ignora la tabla y la columna. Las fotos guardadas se quedan en la
  base y el borrado de cuenta de la imagen anterior **no las elimina** (anonimiza la fila de `user`, no la borra): si se vuelve atrás y
  se borra alguna cuenta, hay que borrar a mano sus filas de `profile_photos` al volver a avanzar.
- Las fotos entran en las copias de Litestream y en `pre-migrate/`, con su misma retención.
- Si otra rama integrada antes ha usado el número 0030, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## 0031 · Esfuerzo de razonamiento por operación: `app_operations.reasoning_effort` (BE-FR-77)

Añade a `app_operations` la columna `reasoning_effort`, nula. **Solo aditiva**: un `ADD COLUMN`, sin tocar filas. No lleva `CHECK`
(obligaría a recrear la tabla): los valores (`none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`) los validan los servicios.

- **Orden de despliegue**: sin requisitos. Se aplica sola al arrancar, tras la copia en `pre-migrate/`. Con la columna nula, las
  peticiones al proveedor son las de antes.
- **Consulta previa**: no hace falta.
- **Volver a una imagen anterior**: arranca con el esquema nuevo e ignora la columna; deja de enviarse el ajuste (manda el valor por
  defecto del modelo), aunque los límites que se subieran para razonar (`max_output_tokens`, coste máximo) siguen puestos.
- Si otra rama integrada antes ha usado el número 0031, se borra esta migración y se vuelve a generar (ARCHITECTURE.md §10).

## Sin migración · Plazo de 24 meses de las IP (BE-FR-83, 2026-12-27)

No cambia el esquema: `user.signup_ip` y `terms_acceptances.ip` ya admitían nulos. La tarea diaria `retention` (04:00,
Europe/Madrid) borra la IP de las altas y de las aceptaciones recogidas antes de las 00:00 del día de hace 24 meses.

- **No se puede deshacer.** Volver a una imagen anterior no recupera las IP borradas; solo quedan en las copias (Litestream y
  `pre-migrate/`) mientras dure su retención.
- **Primera ejecución**: en la primera pasada tras desplegar se borran de golpe las que ya hayan cumplido el plazo.
- **Consulta previa** (cuántas se borrarían hoy):

```sql
SELECT (SELECT count(*) FROM user WHERE signup_ip IS NOT NULL AND created_at < unixepoch('now', '-24 months') * 1000) AS altas,
       (SELECT count(*) FROM terms_acceptances WHERE ip IS NOT NULL AND accepted_at < unixepoch('now', '-24 months') * 1000) AS aceptaciones;
```
