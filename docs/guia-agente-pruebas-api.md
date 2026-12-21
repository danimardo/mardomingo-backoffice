# Guía para un agente que prueba una app contra la API de Cuenta Mardomingo

Documento autocontenido para un **agente de IA que prueba una app cliente** (por ejemplo Secretario AI) contra este
back office. Léelo entero antes de llamar a nada. No hace falta leer el código del back office.

Marcas de fiabilidad que verás en el texto:

- **[Verificado]**: se ejecutó contra una instancia local de pruebas el 2026-12-19 y la respuesta coincide con la que
  se muestra.
- **[Contrato]**: sale de `docs/api/api-v1.md` y no se ha ejecutado al escribir esta guía. Si la respuesta real lo
  contradice, el defecto está en la documentación o en el código: **informa de la discrepancia, no la corrijas
  tú en silencio**.

## 1. Lo que tienes que saber antes de empezar

1. **Esta API no crea usuarios ni saldo.** No existe ningún endpoint para registrar a una persona ni para dar o
   comprar créditos. El registro y la compra se hacen en la **web** (con captcha, verificación por email y pago). La
   app solo puede **iniciar sesión, consultar la cuenta, gastar saldo en operaciones de IA y sincronizar datos**.
   Para probar necesitas una cuenta que **ya exista y tenga saldo** (apartado 3).
2. **Los importes son enteros en microcréditos.** 1 crédito = 1 000 000 microcréditos. Los campos terminan en
   `Micro` (`chargedMicro`, `availableMicro`…). Nunca hay decimales. Formatea tú para mostrar.
3. **Todo error tiene el mismo formato** y un `code` estable (apartado 7). Programa contra el `code`, nunca contra el
   texto de `message`.
4. **Nunca se devuelve ni se registra** la contraseña, el token, el contenido de `/ai/*` ni de `/sync`, ni el
   nombre del modelo o del proveedor. Si tu prueba los ve en una respuesta o en un log, es un fallo a reportar.
5. **No guardes ni imprimas el token** en informes ni en logs de la prueba.

## 2. Dónde está

| Entorno                   | Dirección base                            | Estado                                                               |
| ------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| Producción                | `https://backend.mardomingo.com/api/v1`   | **Cerrada a Internet** hasta el lanzamiento (ADR 0011). No la uses.  |
| Instancia local (pruebas) | `http://127.0.0.1:7340/api/v1` (elegible) | Con simuladores: sin gasto real, sin proveedores reales. Apartado 3. |

Cuando se abra la producción, solo cambia la dirección base. Todo lo demás de esta guía vale igual. La web y la API
comparten dominio; la API se distingue por la ruta `/api/v1/*`.

## 3. Preparar una instancia local de pruebas

Necesitas el repositorio `mardomingo-backoffice`, Node 24 y pnpm. Los comandos son de Git Bash; en PowerShell
cambia la sintaxis de las variables de entorno (`$env:NOMBRE = 'valor'`).

1. **Compilar** una vez: `pnpm install --frozen-lockfile` y `pnpm build`.
2. **Simulador de OpenRouter** (sustituye al proveedor de IA real; responde «Respuesta simulada»):
   `node scripts/perf-mock-openrouter.mjs 4010`. Imprime una línea JSON con su `url`. **Usa la URL que imprime**
   (en la prueba imprimió un puerto distinto del pedido).
3. **Base de datos sembrada** con la app `secretario`, su operación `improve`, los documentos legales vigentes ya
   aceptados y cuentas con saldo:
   `MOCK_OPENROUTER_URL=<url del simulador> node scripts/perf-seed.mjs <ruta/app.db> 3`
   (el `3` es el número de cuentas). La semilla es fija: dos ejecuciones dan los mismos datos. **Borra y recrea** el
   fichero si ya existía.
4. **Arrancar la app** con estas variables (ninguna es secreta, solo valen en `APP_ENV=test`):

   ```text
   APP_ENV=test
   DATABASE_PATH=<ruta/app.db>
   PORT=7340
   HOST=127.0.0.1
   PUBLIC_WEB_URL=http://localhost:7340
   PUBLIC_API_URL=http://localhost:7340
   BETTER_AUTH_URL=http://localhost:7340
   BETTER_AUTH_SECRET=<cualquier texto de 32 o más caracteres>
   EMAIL_HASH_KEY=<cualquier texto de 32 o más caracteres>
   ADMIN_EMAIL=admin@example.test
   PAYMENTS_PROVIDER=simulated
   INVOICING_PROVIDER=none
   CAPTCHA_FAKE=true
   EMAIL_OUTBOX_DIR=<carpeta existente>
   MOCK_OPENROUTER_URL=<url del simulador>
   BODY_SIZE_LIMIT=10M
   ```

   Luego `node build`. **`BODY_SIZE_LIMIT=10M` es obligatorio**: con el valor por defecto (512K) la app se niega a
   arrancar porque no cubre los 10 MB de audio de la app (`app.config.body_limit_incoherent`).

5. **Comprobar**: `GET http://127.0.0.1:7340/api/v1/health` responde `200 {"status":"ok"}` **[Verificado]**.

**Cuentas sembradas** (solo existen en esa base de pruebas; no son secretos):

| Dato       | Valor                                                                    |
| ---------- | ------------------------------------------------------------------------ |
| Email      | `carga1@ejemplo.test`, `carga2@ejemplo.test`… (hasta el número pedido)   |
| Contraseña | `contraseña-carga-123`                                                   |
| App        | `secretario` (cabecera `X-App-Id`)                                       |
| Operación  | `improve` (chat de texto libre)                                          |
| Saldo      | Unos 1 340 créditos por cuenta (varía por cuenta), en una bolsa gratuita |

La bolsa gratuita sembrada lleva una caducidad fija (`2026-11-21`) que ya ha pasado, y aun así contaba al probar. Si
en tu instancia el saldo sale a 0, recrea la base con `perf-seed`.

> **Trampa de codificación.** La contraseña lleva una `ñ`. Desde Git Bash en Windows, escribirla directamente en
> `curl -d '…'` la envía mal y el login falla con `INVALID_CREDENTIALS`. Guarda el cuerpo en un fichero UTF-8 y
> envíalo con `--data-binary @fichero.json`. **[Verificado]**

## 4. Reglas comunes de toda petición

| Cabecera          | Cuándo                     | Valor                                                                                                                                      |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `X-App-Id`        | Siempre, salvo `/health`   | `secretario`. Ausente o desconocida → `400 UNKNOWN_APP`.                                                                                   |
| `X-App-Version`   | Siempre (recomendado)      | `x.y.z`. Con `enforce_version`, menor que la mínima → `426 UPGRADE_REQUIRED`. La mínima de `secretario` en la prueba era `4.0.0`: usa esa. |
| `Authorization`   | Endpoints con Bearer       | `Bearer <token>`. Sin token, caducado, revocado o de otra app → `401 UNAUTHENTICATED`.                                                     |
| `Content-Type`    | Cuerpos JSON               | `application/json` (`multipart/form-data` solo en `/ai/transcribe`).                                                                       |
| `Idempotency-Key` | Recomendada en `/ai/*`     | Un UUID por acción del usuario. Apartado 6.                                                                                                |
| `If-Match`        | Obligatoria en `PUT /sync` | La `revision` que leíste, solo dígitos.                                                                                                    |
| `X-Device-Name`   | Opcional en login          | 1–100 caracteres; se muestra en el panel del usuario.                                                                                      |

- Los cuerpos son **estrictos**: una clave que no figure en el contrato da `400 VALIDATION_ERROR` (`details.field`
  = `body`). **[Verificado]**
- Toda respuesta lleva `X-Request-Id`. Anótalo siempre que informes de un fallo: es el «código de referencia».
- Las fechas son ISO 8601 en UTC.
- Una **sesión (token) está ligada a la app** con la que hiciste login. Con otro `X-App-Id` no vale.

## 5. Recorrido completo (todo **[Verificado]** salvo que se indique)

Variables: `B=http://127.0.0.1:7340/api/v1`, `T=<token>`.

### 5.1 Estado de la app — `GET /app/status` (público, requiere `X-App-Id`)

```text
GET $B/app/status    X-App-Id: secretario   X-App-Version: 4.0.0
200 {"app":{"id":"secretario","name":"Secretario AI"},"minAppVersion":"4.0.0","recommendedAppVersion":"4.0.0",
     "maintenance":{"active":false,"message":""},"limits":{"maxAudioSeconds":300},
     "operations":{"improve":{"timeoutMs":92000}},
     "links":{"register":"…/registro?app=secretario","forgotPassword":"…/recuperar","panel":"…/panel",
              "buyCredits":"…/panel/comprar","prices":"…/precios","terms":"…/terminos","privacy":"…/privacidad",
              "acceptableUse":"…/uso-aceptable"},
     "supportEmail":"soporte@mardomingo.com","announcements":[]}
```

Llámalo **primero y de vez en cuando**: es la única vía para saber si hay mantenimiento o si tu versión es antigua
sin que te rechacen. No devuelve `MAINTENANCE` ni `UPGRADE_REQUIRED`. Las URL de `links` son las que debe usar tu
app para llevar al usuario a **registrarse o comprar créditos en la web**. `operations.<clave>.timeoutMs` es el tiempo
máximo total que debes esperar a esa operación.

**Campos añadidos por la spec 002 (solo aditivos; los de arriba no cambian) [Verificado en pruebas, no en una instancia desplegada]:**

- `schemaVersion` (entero, hoy `1`): sube cuando se añaden campos.
- `limits`: además de `maxAudioSeconds`, `requestsPerMinute`, `maxTextChars`, `maxImageMb` y `maxConcurrent` (`null` = no hay límite de
  peticiones en vuelo por cuenta).
- Por operación: `kind` (`chat`, `transcription` o `image`), `supportsImageInput`, `supportsMaxOutputTokens`, `maxOutputTokens`
  (`null` si no es de chat) y `maxCostMicro` (lo máximo que se reserva por petición).
- `pricing`: `{version, operations:{<clave>:{kind:"chat", inputPerMTokMicro, outputPerMTokMicro, roundingMicro}}}`, el precio en
  micro-créditos por millón de tokens. El cobro por precio de catálogo nunca supera `tokens × tarifa` más `roundingMicro`; el coste real
  lo informa el proveedor, así que úsalo como estimación, no como tope de cobro. Una operación sin precio conocido no aparece. Nunca
  incluye modelo ni proveedor.

### 5.2 Iniciar sesión — `POST /auth/login` (público)

```text
POST $B/auth/login   {"email":"carga1@ejemplo.test","password":"…"}
200 {"token":"…","expiresAt":"2027-01-18T17:08:36.317Z",
     "user":{"email":"carga1@ejemplo.test","roles":["user"]},"pendingAcceptances":[]}
```

- El token caduca a los **30 días sin uso** (`expiresAt` se desplaza con el uso).
- `pendingAcceptances` lista documentos legales sin aceptar (apartado 5.6). Con pendientes, el login funciona pero
  `/ai/*` dará `403 TERMS_ACCEPTANCE_REQUIRED`.
- Errores **[Contrato]**: `INVALID_CREDENTIALS` (email o contraseña mal, sin distinguirlos), `EMAIL_NOT_VERIFIED`,
  `ACCOUNT_BLOCKED`, `LOGIN_TEMPORARILY_LOCKED` (demasiados fallos del mismo email en 15 minutos; trae `Retry-After`),
  `RATE_LIMITED` (límite por IP; trae `Retry-After`). Respeta siempre `Retry-After` y **no repitas logins fallidos
  en bucle**: bloquearías la cuenta de prueba.

### 5.3 Mi cuenta y saldo — `GET /me` (Bearer)

```text
200 {"email":"carga1@ejemplo.test","roles":["user"],
     "balance":{"totalMicro":1342017919,"reservedMicro":0,"availableMicro":1342017919,"freeMicro":1342017919,
                "paidMicro":0,"debtMicro":0,"nextFreeExpiry":"2026-11-21T09:00:00.000Z"},
     "lowBalanceThresholdMicro":null,"hasRealPurchase":false,"pendingAcceptances":[]}
```

`availableMicro = totalMicro − reservedMicro`. Es lo que puede gastar: durante una operación hay una **reserva**
(`reservedMicro`) que se libera al terminar. `debtMicro > 0` bloquea nuevas operaciones.

### 5.4 Pedir algo a la IA — `POST /ai/chat` (Bearer)

```text
POST $B/ai/chat   Idempotency-Key: <uuid>
{"operation":"improve","messages":[{"role":"user","content":"Corrige: hola kmo estas"}]}
200 {"text":"Respuesta simulada","json":null,"structuredValid":null,"toolCalls":null,"truncated":false,
     "operationId":"op_…","chargedMicro":776480,
     "balance":{"totalMicro":1341241439,"reservedMicro":0,"availableMicro":1341241439,"debtMicro":0}}
```

- `operation` es la clave de una operación **activa de la app** (`improve` en la siembra). No puedes elegir el
  modelo ni el proveedor: no existen en la API.
- En operaciones de texto libre se envía `messages`; en operaciones con plantilla, `variables` (y nunca `messages`).
- `response_format` y `tools`/`tool_choice` solo se aceptan si la operación los admite **[Contrato]**.
- El cobro del ejemplo es 776 480 µcréditos (0,77648 créditos) y el saldo bajó exactamente esa cantidad.
- Un resultado `structuredValid: false` se cobra igualmente **[Contrato]**.
- `maxOutputTokens` (opcional, entero ≥ 1, spec 002): tope de salida de esta petición. Si supera el de la operación, `400
VALIDATION_ERROR` con `details.field: "maxOutputTokens"`. La reserva usa la entrada real más ese tope, así que un tope ajustado deja
  pasar más peticiones simultáneas con el mismo saldo.
- La respuesta incluye `usage: {inputTokens, outputTokens}` (tokens del proveedor, sin modelo).
- Un texto o una imagen por encima del límite efectivo dan `413 PAYLOAD_TOO_LARGE` con `details.maxChars` o `details.maxMb`.
- Si el proveedor rechaza el contenido (moderación): `502 PROVIDER_ERROR` con `details.retryable: false` (decisión D-02, pendiente de
  confirmar por el propietario): no se cobra y no merece reintento.

### 5.5 Otras operaciones de IA **[Contrato; no ejecutadas]**

- `POST /ai/transcribe`: `multipart/form-data` con `operation` y `file` (audio). Respuesta
  `{ text, providerUsed, audioSeconds, operationId, chargedMicro, balance }`. Errores propios: `AUDIO_TOO_LONG`,
  `PAYLOAD_TOO_LARGE`, `TRANSCRIPTION_FAILED`.
- `POST /ai/image`: `{ operation, prompt }` o `{ operation, variables }`. Respuesta
  `{ imageDataUrl, operationId, chargedMicro, balance }`. La instancia sembrada **no tiene operaciones de audio ni
  de imagen**: llamar con `improve` da `400 VALIDATION_ERROR` (`field: "operation"`) **[Verificado]**. Para probarlas
  hay que crear esas operaciones desde el panel de administración o ampliar la siembra.

### 5.6 Documentos legales — `POST /me/accept-terms` (Bearer)

Cuerpo `{"documents":[{"document":"terms","version":"<versión vigente>"}]}` → `204`. La versión **debe ser la
vigente** que viene en `pendingAcceptances[].version`; una versión inexistente da
`400 VALIDATION_ERROR` (`field: "documents"`) **[Verificado]**. Aceptar lo ya aceptado es seguro (`204`) **[Contrato]**.
Las cuentas sembradas ya los tienen aceptados.

### 5.7 Sincronización — `GET /sync` y `PUT /sync` (Bearer)

```text
GET $B/sync             → 200 {"revision":1,"data":{}}
PUT $B/sync  If-Match: 1  {"data":{"quickTexts":{"value":["hola"],"updatedAt":1}}}   → 200 {"revision":2}
PUT $B/sync  If-Match: 1  {"data":{}}   (revisión ya antigua)   → 412 SYNC_CONFLICT
PUT $B/sync  (sin If-Match)             → 400 VALIDATION_ERROR  details.field = "If-Match"
GET $B/sync             → 200 {"revision":2,"data":{"quickTexts":{"value":["hola"],"updatedAt":1}}}
```

El `PUT` **sustituye el documento entero** y exige la `revision` que leíste. Si recibes `412`, vuelve a leer, **fusiona
tú** y reintenta. Las categorías admitidas y su forma las fija la app (`apps.sync_schema`); una categoría que no
declare el esquema da `400` **[Contrato]**. `GET /defaults` devuelve los valores predeterminados con la misma forma, sin `revision`
(`200 {"data":{}}` en la instancia de pruebas).

### 5.8 Cerrar sesión — `POST /auth/logout` (Bearer, sin cuerpo)

`204`. A partir de ahí el token da `401 UNAUTHENTICATED`. Un cuerpo no vacío da `400`.

### 5.8 bis Iniciar sesión por el navegador (apps de escritorio; spec 003) **[Verificado en pruebas automáticas]**

Alternativa a `POST /auth/login` para una app que abre el navegador (OAuth 2.0 con código y PKCE S256, cliente público, sin secreto ni token de refresco). Solo funciona si el administrador ha activado «Inicio de sesión por el navegador» para la app (por defecto desactivado).

1. La app genera un `code_verifier` aleatorio (43–128 caracteres `A-Za-z0-9-._~`), calcula `code_challenge = BASE64URL(SHA256(code_verifier))`, abre un servidor en `127.0.0.1:<puerto libre 1024–65535>` y abre en el navegador: `GET /autorizar?response_type=code&client_id=<slug>&redirect_uri=http://127.0.0.1:<puerto>/callback&state=<aleatorio>&code_challenge=<desafío>&code_challenge_method=S256[&intent=register][&device_name=<equipo>]`. Un retorno que no sea `http://127.0.0.1` o `[::1]` con el camino registrado (por defecto `/callback`) nunca recibe redirección: la propia página muestra el error.
2. La persona entra (o se registra), ve siempre la confirmación y pulsa «Permitir» o «Cancelar». El navegador vuelve a la app con `?code=...&state=...` (o `?error=access_denied&state=...`). Comprueba que `state` coincide.
3. La app canjea el código, una sola vez y en menos de 60 s: `POST /api/v1/auth/token` con `X-App-Id`, `X-App-Version` y `X-Device-Name` y el cuerpo `{"grant_type":"authorization_code","code":"…","code_verifier":"…","redirect_uri":"…"}`. La respuesta es la de `POST /auth/login` (token Bearer con caducidad deslizante de 30 días, usuario y documentos pendientes).
4. Errores: cualquier fallo del código (inexistente, caducado, ya usado, verificador o retorno distintos, otra app) da `400 INVALID_GRANT` sin distinguir el motivo; reutilizar un código revoca la sesión que emitió. `429` con `Retry-After` ante exceso de solicitudes o de canjes fallidos. Pruebas sintéticas: `tests/builders/desktop-client.ts` y `e2e/oauth.spec.ts`.

### 5.9 Otros

- `POST /auth/resend-verification` `{ "email": … }` → **siempre `202` sin cuerpo**, exista o no la cuenta (no revela
  si existe). Solo el límite por IP responde `429`.
- `GET /openapi.json` (Bearer, con `X-App-Id`) → `200` con el OpenAPI 3.1 completo. No es público.
- `GET /health` → `200 {"status":"ok"}`; sin `X-App-Id`; responde con cualquier `Host`.

## 6. Reintentos e idempotencia (importante para no cobrar dos veces)

Envía en cada llamada a `/ai/*` una `Idempotency-Key` (UUID) **nueva por acción del usuario**, y **reutiliza la misma
clave si reintentas esa misma acción** (por ejemplo, tras perder la conexión).

| Situación de la clave                                             | Respuesta                                 | ¿Cobra?       |
| ----------------------------------------------------------------- | ----------------------------------------- | ------------- |
| Misma clave, operación anterior **ya entregada**                  | `409 DUPLICATE_REQUEST` con `operationId` | No            |
| Misma clave, operación anterior **en curso**                      | `409 REQUEST_IN_PROGRESS`                 | No            |
| Misma clave, anterior terminó pero **no se te entregó**           | Se ejecuta de nuevo, `200`                | **No**        |
| Anterior falló o se canceló antes de que respondiera el proveedor | Se ejecuta de nuevo                       | Según el caso |
| Sin clave, o fuera de la ventana (10 minutos por defecto)         | Petición nueva                            | Sí            |

`DUPLICATE_REQUEST` **[Verificado]**: segunda llamada con la misma clave →
`409 {"error":{"code":"DUPLICATE_REQUEST","message":"Esta petición ya se procesó.","details":{"operationId":"op_…"}}}`.
La clave es **por usuario**, no por operación ni por contenido. Reutilizar una clave con otro cuerpo se trata como el
mismo intento. No se guarda el contenido para reenviártelo: si ya se entregó, el resultado no se puede recuperar.
Si cierras la conexión antes de recibir la respuesta, el servidor cancela y **no cobra** si aún no había respondido
el proveedor.

## 7. Errores y qué hacer en cada uno

Formato único (**[Verificado]**). Las filas marcadas **[Verificado]** se vieron en la instancia local; **las demás son [Contrato]**:

```json
{ "error": { "code": "UNAUTHENTICATED", "message": "Texto en español", "details": {} } }
```

| HTTP | `code`                                                             | Qué significa y qué debe hacer tu app                                                                                                                                                                                                                           |
| ---- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`                                                 | Petición mal formada, clave desconocida u operación inexistente. `details.field` dice dónde. No reintentes igual.                                                                                                                                               |
| 400  | `UNKNOWN_APP`                                                      | `X-App-Id` ausente o desconocido (**[Verificado]**).                                                                                                                                                                                                            |
| 401  | `UNAUTHENTICATED`                                                  | Sin token, caducado, revocado o de otra app (**[Verificado]**). Vuelve a iniciar sesión.                                                                                                                                                                        |
| 401  | `INVALID_CREDENTIALS`                                              | Email o contraseña incorrectos (**[Verificado]**).                                                                                                                                                                                                              |
| 402  | `INSUFFICIENT_BALANCE`                                             | Saldo disponible insuficiente o deuda. `details` trae `requiredMicro`, `availableMicro`, `totalMicro`, `reservedMicro`, `debtMicro` y `reason` (`balance`, `reserve` por saldo retenido por otras peticiones, o `debt`). Lleva al usuario a `links.buyCredits`. |
| 402  | `DAILY_FREE_LIMIT_REACHED`                                         | Cuenta sin compras reales que alcanza su tope diario gratuito.                                                                                                                                                                                                  |
| 403  | `EMAIL_NOT_VERIFIED`                                               | Solo en login. Ofrece `POST /auth/resend-verification`.                                                                                                                                                                                                         |
| 403  | `ACCOUNT_BLOCKED`                                                  | Solo en login. Cuenta bloqueada: dirige a soporte (`supportEmail`).                                                                                                                                                                                             |
| 403  | `TERMS_ACCEPTANCE_REQUIRED`                                        | Hay documentos legales pendientes. Muéstralos y llama a `/me/accept-terms`.                                                                                                                                                                                     |
| 403  | `ORIGIN_NOT_ALLOWED`                                               | Solo apps web: el `Origin` no está en la lista de la app.                                                                                                                                                                                                       |
| 404  | `NOT_FOUND`                                                        | Ruta inexistente (**[Verificado]**). 405 `METHOD_NOT_ALLOWED` si el método no existe.                                                                                                                                                                           |
| 409  | `REQUEST_IN_PROGRESS` / `DUPLICATE_REQUEST`                        | Ver apartado 6.                                                                                                                                                                                                                                                 |
| 412  | `SYNC_CONFLICT`                                                    | `If-Match` no coincide (**[Verificado]**). Relee, fusiona y reintenta.                                                                                                                                                                                          |
| 413  | `PAYLOAD_TOO_LARGE` / `AUDIO_TOO_LONG` / `OPERATION_TOO_EXPENSIVE` | Contenido demasiado grande o coste máximo estimado por encima del tope.                                                                                                                                                                                         |
| 426  | `UPGRADE_REQUIRED`                                                 | Tu `X-App-Version` es menor que la mínima. La app debe actualizarse.                                                                                                                                                                                            |
| 429  | `RATE_LIMITED` / `LOGIN_TEMPORARILY_LOCKED`                        | Demasiadas peticiones. **Espera `Retry-After` segundos** antes de reintentar.                                                                                                                                                                                   |
| 502  | `PROVIDER_ERROR` / `TRANSCRIPTION_FAILED`                          | Falló el proveedor de IA. No se cobra. Reintenta con la misma `Idempotency-Key`, con espera creciente.                                                                                                                                                          |
| 504  | `PROVIDER_TIMEOUT`                                                 | Se agotó el tiempo de la operación. No se cobra.                                                                                                                                                                                                                |
| 500  | `INTERNAL_ERROR`                                                   | Error interno. Anota el `X-Request-Id` y repórtalo.                                                                                                                                                                                                             |
| 503  | `MAINTENANCE` / `SERVICE_LIMITED` / `APP_DISABLED`                 | Mantenimiento (`message` es el texto del administrador), freno global de gasto o app deshabilitada. Espera.                                                                                                                                                     |

Orden en el que se evalúan las comprobaciones (el primer fallo manda): app conocida → app activa → origen → límite por IP
→ sesión → versión → mantenimiento → freno global → documentos pendientes → idempotencia → validación → frecuencia
→ coste máximo → saldo. Por eso, por ejemplo, una app inexistente se rechaza **antes** que un token inválido.

## 8. Lista de comprobaciones para el agente probador

Marca cada una como **comprobado**, **fallo** (con `X-Request-Id`) o **no verificable**. Los resultados esperados con
marca **[Verificado]** ya se vieron en la instancia local.

| #   | Qué probar                                                                  | Resultado esperado                                                                |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | `GET /health`                                                               | `200 {"status":"ok"}` **[Verificado]**                                            |
| 2   | `GET /app/status` con `X-App-Id: secretario`                                | `200`, `maintenance.active=false` **[Verificado]**                                |
| 3   | `GET /app/status` con una app inventada                                     | `400 UNKNOWN_APP` **[Verificado]**                                                |
| 4   | Login con credenciales correctas                                            | `200` con `token` **[Verificado]**                                                |
| 5   | Login con contraseña mala (una sola vez)                                    | `401 INVALID_CREDENTIALS` **[Verificado]**                                        |
| 6   | `GET /me` con token                                                         | `200` con saldo positivo **[Verificado]**                                         |
| 7   | `GET /me` sin token                                                         | `401 UNAUTHENTICATED` **[Verificado]**                                            |
| 8   | `POST /ai/chat` con `improve` y una `Idempotency-Key`                       | `200`, `chargedMicro > 0`, saldo baja exactamente `chargedMicro` **[Verificado]** |
| 9   | Repetir 8 con la misma clave                                                | `409 DUPLICATE_REQUEST`, saldo **sin** cambio **[Verificado]**                    |
| 10  | `POST /ai/chat` con `operation` inexistente                                 | `400 VALIDATION_ERROR` (`field: operation`) **[Verificado]**                      |
| 11  | `POST /ai/chat` con una clave extra (`model`)                               | `400 VALIDATION_ERROR` (`field: body`) **[Verificado]**                           |
| 12  | `GET /sync`, luego `PUT /sync` con `If-Match` correcto                      | `200 {"revision":2}` **[Verificado]**                                             |
| 13  | `PUT /sync` con `If-Match` antiguo                                          | `412 SYNC_CONFLICT` **[Verificado]**                                              |
| 14  | `PUT /sync` sin `If-Match`                                                  | `400` (`field: If-Match`) **[Verificado]**                                        |
| 15  | `GET /defaults`                                                             | `200 {"data":{}}` **[Verificado]**                                                |
| 16  | `POST /auth/resend-verification` con un email inexistente                   | `202` sin cuerpo **[Verificado]**                                                 |
| 17  | `GET /openapi.json` con token                                               | `200` con el OpenAPI **[Verificado]**                                             |
| 18  | `POST /auth/logout`, luego `GET /me` con el mismo token                     | `204`, después `401` **[Verificado]**                                             |
| 19  | Ruta inexistente `/api/v1/nada`                                             | `404 NOT_FOUND` **[Verificado]**                                                  |
| 20  | Chat con saldo insuficiente (cuenta sin crédito)                            | `402 INSUFFICIENT_BALANCE` **[Contrato; hay que preparar la cuenta]**             |
| 21  | Muchos logins fallidos del mismo email en 15 minutos                        | `429 LOGIN_TEMPORARILY_LOCKED` con `Retry-After` **[Contrato]**                   |
| 22  | Mantenimiento activo desde el panel de administración                       | `/app/status` lo informa; `/ai/*` da `503 MAINTENANCE` **[Contrato]**             |
| 23  | Transcripción de un audio corto                                             | `200` con `text` **[Contrato; no hay operación sembrada]**                        |
| 24  | Imagen                                                                      | `200` con `imageDataUrl` **[Contrato; no hay operación sembrada]**                |
| 25  | Cerrar la conexión a mitad de una operación y reintentar con la misma clave | No se cobra dos veces **[Contrato; no probado]**                                  |

## 9. Qué no puede comprobar este entorno

- **La IA real.** El simulador siempre responde «Respuesta simulada»: la calidad de las respuestas, los modelos de
  respaldo y los costes reales de proveedor no se pueden evaluar aquí.
- **Registro y pago.** Se hacen en la web, con captcha; en esta instancia el captcha es falso (`CAPTCHA_FAKE=true`) y
  el pago es simulado. No existe por API.
- **Audio e imagen**, por no haber operaciones sembradas (comprobaciones 23 y 24).
- **Producción.** Está cerrada; nada de lo anterior se ha ejecutado contra `backend.mardomingo.com`.

## 10. Fuentes (más detalle)

- `docs/api/api-v1.md`: contrato completo de cada endpoint, con los eventos de log.
- `docs/api/openapi-v1.json`: el mismo contrato en OpenAPI 3.1, generado desde el código. Si discrepa del
  Markdown, manda el OpenAPI y es un defecto a reportar.
- `docs/manual-api.md` (parte 2): guía práctica con ejemplos `curl` y JavaScript, para personas.
