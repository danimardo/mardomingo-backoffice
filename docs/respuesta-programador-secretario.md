# Respuesta al programador de Secretario AI sobre la integración con Cuenta Mardomingo

**Para**: la persona que desarrolla Secretario AI (Tauri 2, Svelte 5, Rust; Windows y Linux).
**De**: el back office de Cuenta Mardomingo (`mardomingo-backoffice`).
**Fecha**: 2026-12-20. **Estado**: borrador para revisión del propietario antes de enviarlo.

Este documento contesta, punto por punto, a la solicitud de integración de Secretario AI. Es autocontenido: no hace
falta leer el código. Cada afirmación lleva una de estas marcas:

- **[Verificado]**: comprobado en el código o en la documentación del repositorio al redactar este documento (se cita
  dónde). No significa que se haya ejecutado contra un servidor desplegado: **producción está cerrada** y nada de lo de
  aquí se ha probado contra `backend.mardomingo.com`.
- **[Decide el propietario]**: depende de una decisión que aún no se ha tomado. Se dice qué se propone.
- **[No verificado]**: no se ha comprobado y no se afirma.
- **[En la rama 002]**: está implementado en la rama `002-lexvox-ia-creditos` pero todavía no integrado en la rama de
  producción ni desplegado. Es aditivo: no cambia nada que ya funcione.

Si la realidad difiere de lo que dice este documento, vale la realidad: avísanos con el `X-Request-Id` de la respuesta.

---

## 0. Resumen

| Punto                             | Respuesta corta                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Inicio de sesión por navegador | **No existe hoy.** Se prepara como una funcionalidad nueva (OAuth 2.0 _Authorization Code_ con PKCE y retorno por _loopback_). Sin fecha. Mientras tanto sigue `POST /auth/login` con email y contraseña.           |
| 2. Configuración de Secretario    | App `secretario`; URL `https://backend.mardomingo.com/api/v1`; producción cerrada y sin _staging_ público; 11 operaciones sembradas (inactivas hasta que el administrador las active); bienvenida a 0 créditos.     |
| 3. Descripciones automáticas      | Recomendamos **dos operaciones propias y baratas**, creadas por configuración (sin código), con salida y coste acotados. La respuesta ya trae el coste cobrado.                                                     |
| 4. URLs y compra completada       | Las URL salen de `GET /app/status` (campo `links`). No hay notificación de compra: se actualiza el saldo con `GET /me`.                                                                                             |
| 5. Sincronización                 | Sí: `/sync` y `/defaults` cubren lo que pide Secretario (5 categorías declaradas). La fusión de conflictos la hace la app. Faltan por cargar los valores predeterminados de Secretario **[Decide el propietario]**. |
| 6. Entorno de integración         | Instancia local con simuladores (sin coste real), cuentas con saldo, errores forzables. No hay entorno de pruebas público.                                                                                          |

---

## 1. Autenticación mediante navegador

### 1.1 Estado real

**[Verificado]** (`docs/api/api-v1.md`, E02 y E04): hoy solo existe `POST /auth/login` con `email` y `password`, y
`POST /auth/logout`. **No hay** ningún flujo de autorización por navegador (ni OAuth 2.0 ni equivalente), ni
`/authorize`, ni canje de códigos, ni _refresh token_.

Cómo es la sesión que existe hoy (todo **[Verificado]** en `api-v1.md`, E02, E04 y 1.2):

- El login devuelve `{ token, expiresAt, user: { email, roles }, pendingAcceptances }`.
- El `token` es **opaco** y está **ligado a la app** (`X-App-Id`) con la que se hizo el login: con otra app da
  `401 UNAUTHENTICATED`.
- Caduca a los **30 días sin uso** (ventana deslizante): cualquier llamada autenticada, incluida `GET /me`, la renueva.
  No hay _refresh token_: cuando caduca, la app recibe `401 UNAUTHENTICATED` y la persona vuelve a identificarse.
- `X-Device-Name` (1–100 caracteres) y `X-App-Version` se guardan en la sesión y se muestran en el panel del usuario.
- `POST /auth/logout` revoca la sesión del token con efecto inmediato. Un bloqueo de la cuenta por la administración
  revoca todas sus sesiones.
- No lleva ningún secreto de cliente: la app solo guarda el token.

### 1.2 Lo que se prepara

**[Decide el propietario] — decidido el 2026-12-20 en lo esencial**: el propietario ha elegido preparar un flujo
**_Authorization Code_ con PKCE y retorno por _loopback_** (`http://127.0.0.1:<puerto>`), el estándar para aplicaciones
de escritorio (RFC 8252). Se tramitará como una funcionalidad aparte (spec 003), con su plan, tareas y análisis de
seguridad.

Lo que se ha acordado hasta ahora, y lo que **no**:

| Aspecto                                      | Estado                                                                                                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mecanismo                                    | _Authorization Code_ + PKCE, retorno a `127.0.0.1`, sin secreto de cliente en el ejecutable (cliente público). Decidido.                             |
| Registro, identificación y sesión web previa | Objetivo de diseño: el usuario se registra o entra en la web y puede aprovechar su sesión web si ya la tiene. Sin detalle de implementación todavía. |
| Vinculación con app y dispositivo            | Objetivo de diseño: el token resultante seguirá ligado a la app y llevará el nombre de dispositivo, como hoy.                                        |
| Cancelación y caducidad de la autorización   | Objetivo de diseño: códigos de un solo uso y de vida corta. Los valores concretos no están decididos.                                                |
| Renovación, cierre y revocación              | Objetivo de diseño: se mantiene la sesión deslizante de 30 días y la revocación actual. No se ha decidido si habrá _refresh token_.                  |
| Rutas, parámetros y formato                  | **No definidos.** No los implementes todavía: se publicarán en el contrato (`docs/api/api-v1.md` y `openapi-v1.json`) antes de programarlos.         |
| Calendario                                   | **Pendiente.** No hay fecha ni compromiso de plazo.                                                                                                  |

### 1.3 Mientras tanto (funciona hoy)

1. «Iniciar sesión» en Secretario: formulario propio con email y contraseña → `POST /auth/login`. La app guarda el token
   en el almacén seguro del sistema y **nunca la contraseña**.
2. «Crear cuenta»: abre en el navegador la URL `links.register` de `GET /app/status`
   (`https://backend.mardomingo.com/registro?app=secretario`). **[Verificado]** (`apps/service.ts`). Tras registrarse y
   verificar el email, la web muestra una página de bienvenida (`/panel/bienvenida`) con los pasos siguientes, y la
   persona vuelve a Secretario a iniciar sesión con las mismas credenciales.
3. Recuperar contraseña: `links.forgotPassword` (`/recuperar`).

---

## 2. Configuración de Secretario

### 2.1 URL base y entornos

- **Producción**: `https://backend.mardomingo.com/api/v1`. **[Verificado]** (ADR 0010: un solo dominio para la web y la API;
  la API se distingue por la ruta `/api/v1/*`).
- **Estado de producción**: **cerrada a Internet hasta el lanzamiento** (ADR 0011). **[Decide el propietario]**: la
  fecha de apertura no está fijada.
- **Entorno de pruebas público**: **no existe** (ADR 0011: no hay _staging_; `docs/operaciones/verificacion-staging.md` lo
  trata como verificación en producción cerrada). Para integrar hay una instancia local con simuladores: punto 6.

### 2.2 Identificador de aplicación

**[Verificado]** (`apps/seed.ts`): el identificador público es **`secretario`** y se envía en la cabecera
`X-App-Id: secretario` en todas las peticiones salvo `GET /health`. Nombre: «Secretario AI». Tipo de cliente: `desktop`
(sin `Origin`, sin CORS).

- **Versión mínima**: `minAppVersion = 4.0.0`, `recommendedAppVersion = 4.0.0` y comprobación activa
  (`enforce_version`). Una petición autenticada con `X-App-Version` menor o ausente devuelve `426 UPGRADE_REQUIRED`.
  Envía siempre `X-App-Version: x.y.z` con la versión real. `GET /app/status` y `POST /auth/logout` no exigen versión.
  **[Decide el propietario]** si 4.0.0 es el valor definitivo para el lanzamiento (el administrador lo cambia en el panel).

### 2.3 Operaciones

**[Verificado]** (`apps/defaults.ts`, `SECRETARIO_OPERATIONS`): se siembran 11 operaciones. **Se crean inactivas
(`active = false`): hasta que el administrador las active en el panel, devuelven `400 VALIDATION_ERROR` con
`details.field = "operation"`.** **[No verificado]** cuáles están activas en el despliegue real: depende del propietario.

| Clave                 | Tipo          | Nombre                  | Tiempo máx. por intento | Imagen de entrada |
| --------------------- | ------------- | ----------------------- | ----------------------- | ----------------- |
| `improve`             | chat          | Procesar                | 45 s                    | no                |
| `enhance`             | chat          | Mejorar                 | 45 s                    | no                |
| `fix`                 | chat          | Corregir                | 45 s                    | no                |
| `beautify`            | chat          | Embellecer Markdown     | 45 s                    | no                |
| `translate`           | chat          | Traducir                | 45 s                    | no                |
| `image-transcription` | chat          | Transcripción de imagen | 60 s                    | **sí**            |
| `direct-prompt`       | chat          | Prompt directo          | 45 s                    | no                |
| `custom-prompt`       | chat          | Prompts personalizados  | 45 s                    | no                |
| `adhoc-prompt`        | chat          | Prompt ad hoc           | 45 s                    | no                |
| `transcription`       | transcripción | Transcripción de audio  | 45 s                    | —                 |
| `image-generation`    | imagen        | Generación de imagen    | 60 s                    | —                 |

- Todas son de **texto libre** (envías `messages`, no `variables`). Ninguna admite `response_format` ni `tools`
  (`structured_output: false`, `tools: false`).
- El **modelo y el proveedor no se revelan** nunca en la API. Tú eliges solo la clave de operación.
- El tiempo que debes esperar de verdad **no es el de la tabla**: es `operations.<clave>.timeoutMs` de
  `GET /app/status`, que es el tiempo máximo **total** (con reintentos y respaldos). En la instancia de pruebas,
  `improve` publicó 92 000 ms (`docs/guia-agente-pruebas-api.md`, 5.1, **[Verificado]**).
- La temperatura sembrada de todas es 0,7; la fija el servidor (no se envía en la petición).

### 2.4 Límites de texto, imágenes y audio

**[Verificado]** (`apps/defaults.ts`: `DEFAULT_SETTINGS` y `SECRETARIO_OVERRIDES`). Valores **por defecto**; el
administrador puede cambiarlos (global → app → operación). Los efectivos de la app los publica `GET /app/status`:

| Límite                                 | Valor por defecto                | Dónde leerlo                                    |
| -------------------------------------- | -------------------------------- | ----------------------------------------------- |
| Texto por petición (`messages`)        | 200 000 caracteres               | `limits.maxTextChars` **[En la rama 002]**      |
| Imagen (cada una, decodificada)        | 10 MB; formatos png, jpeg y webp | `limits.maxImageMb` **[En la rama 002]**        |
| Audio: duración                        | 300 s (+ 10 s de tolerancia)     | `limits.maxAudioSeconds`                        |
| Audio: tamaño                          | 10 MB                            | — (no se publica)                               |
| Transcripciones simultáneas por cuenta | 2                                | — (no se publica)                               |
| Peticiones de IA por minuto y cuenta   | 30                               | `limits.requestsPerMinute` **[En la rama 002]** |
| Documento de sincronización            | 1 024 KB                         | — (no se publica)                               |

- Las imágenes solo se admiten como _data URL_ (`data:image/(png|jpeg|webp);base64,…`), nunca como URL remota, y solo
  en operaciones con entrada de imagen (aquí, `image-transcription`).
- Superar un límite devuelve `413 PAYLOAD_TOO_LARGE` (o `AUDIO_TOO_LONG` con `details.maxSeconds`). Con la rama 002,
  `PAYLOAD_TOO_LARGE` añade `details.maxChars` o `details.maxMb` **[En la rama 002]**.
- Al desplegar con audio de 10 MB, el servidor exige `BODY_SIZE_LIMIT` ≥ 10 MB (si no, se niega a arrancar).

### 2.5 Tarifas por operación

**No hay una tabla fija de precios por operación**, y no la inventamos. Cómo se calcula lo cobrado **[Verificado]**
(`api-v1.md` E07 y `defaults.ts`):

> coste real que informa el proveedor × (1 + comisión del proveedor) × tipo de cambio USD→EUR × margen × créditos por euro

Valores por defecto vigentes: comisión de OpenRouter 5,5 %, margen global ×2 (`margin_global`), 1 000 créditos por euro
(`credits_per_eur_usage`). El tipo de cambio USD→EUR se actualiza desde el BCE y la administración puede fijar uno manual (alerta si queda sin actualizar); se consulta en Economía. Ejemplo oficial de
`api-v1.md`: una corrección de un párrafo con coste de proveedor de 0,0004 USD se cobra **776 480 microcréditos**
(0,77648 créditos). **1 crédito = 1 000 000 microcréditos**, 1 000 créditos = 1 €.

Qué puedes saber **antes** de pedir una operación:

- **Tope duro de reserva por operación** (`maxCostMicro`) **[Verificado]** (`defaults.ts`, aprobados el 2026-10-11): las
  operaciones de corrección y traducción (`improve`, `enhance`, `fix`, `beautify`, `translate`) y `image-transcription`,
  12 créditos; las de prompt (`direct-prompt`, `custom-prompt`, `adhoc-prompt`), 100 créditos; `transcription`, 25
  créditos; `image-generation`, 200 créditos. Es lo máximo que se **reserva**, no lo que se cobra: el cobro es el coste
  real. Si el coste máximo estimado de una petición supera el tope → `413 OPERATION_TOO_EXPENSIVE`.
- **Precio por token publicado** **[En la rama 002]**: `GET /app/status` incluirá `pricing.operations.<clave>`
  con `inputPerMTokMicro`, `outputPerMTokMicro` y `roundingMicro`, y `operations.<clave>.maxCostMicro`. Solo aparece para
  las operaciones de chat cuyo modelo tiene precio conocido en la caché de modelos; si no, no se publica nada (no se
  inventa). **[No verificado]** que el despliegue real tenga esa caché poblada. Es una **estimación**, no un tope de
  cobro: el coste real lo informa el proveedor y puede diferir del precio de catálogo.
- **Paquetes de créditos** **[Verificado]** (`DEFAULT_PACKS`): 5 € (5 000 créditos), 10 € con 5 % de bono, 25 € con 10 %
  de bono. El propietario puede cambiarlos.
- La página pública `/precios` muestra **costes orientativos** pensados para personas.
- **[Decide el propietario]**: los precios definitivos por operación (modelos y margen aprobados) y su publicación.

### 2.6 Créditos iniciales o gratuitos

**[Verificado]** (`defaults.ts`, `DEFAULT_SETTINGS.welcome_credits = 0`; `docs/manual-api.md`): **una cuenta nueva no recibe
ningún crédito de bienvenida, en ninguna app** (decisión del propietario, diciembre de 2026). La persona tiene saldo 0
hasta que compra créditos. **[En la rama 002]**: el valor por defecto 0 todavía no está desplegado; una base de datos ya
sembrada conserva el suyo y el administrador debe cambiarlo en Economía. **[No verificado]** el valor real en producción.

Consecuencia para la app: tras el primer login, `GET /me` mostrará `balance.availableMicro = 0` y la primera operación de
IA dará `402 INSUFFICIENT_BALANCE`. Conviene mostrar «Compra créditos» con `links.buyCredits`, no un error genérico.
Hay un freno global de gasto para cuentas sin compras reales (`503 SERVICE_LIMITED`) y un tope diario gratuito
(`402 DAILY_FREE_LIMIT_REACHED`) que aplican a ese tipo de cuenta **[Verificado]** (`api-v1.md`, tabla 2).

---

## 3. Operaciones adicionales de IA: descripciones breves

### 3.1 Recomendación

Para las descripciones breves de prompts personalizados y de textos rápidos **no reutilices `improve` ni `custom-prompt`**:
tienen topes pensados para tareas grandes (12 y 100 créditos de reserva) y mezclan este gasto con el de las tareas
principales. Recomendamos **dos operaciones propias** (valores **confirmados por el propietario el 2026-12-20**; se crean en el panel al abrir producción):

| Clave propuesta    | Para qué                                     | Tipo | Modo  | Temperatura | `maxOutputTokens` | Tope de coste (`maxCostMicro`) | Límite de texto de entrada |
| ------------------ | -------------------------------------------- | ---- | ----- | ----------- | ----------------- | ------------------------------ | -------------------------- |
| `describe_prompt`  | Descripción breve de un prompt personalizado | chat | libre | 0,3         | 80                | 500 000 (0,5 créditos)         | 4 000 caracteres           |
| `describe_snippet` | Descripción breve de un texto rápido         | chat | libre | 0,3         | 80                | 500 000 (0,5 créditos)         | 4 000 caracteres           |

**[Decide el propietario]**: las claves, la temperatura, `maxOutputTokens`, el tope de coste y el límite de texto son una
**propuesta de partida** y deben ajustarse tras medir el coste real con el modelo elegido. Las claves deben ser
estables una vez publicadas (patrón `^[a-z][a-z0-9_-]*$`). Cada operación se crea **desde el panel de administración**
(ficha de la app `secretario`, sección de operaciones), **sin escribir código**, y queda auditada
(**[No verificado]** el recorrido exacto de la pantalla de alta de una operación nueva). El modelo lo elige el
propietario y no se revela en la API. Se necesita un modelo barato; el límite por operación admite
`max_text_chars` y `max_image_mb` **[Verificado]** (`json-schemas.ts`, `OperationLimits`).

### 3.2 Cómo evitar cargos inesperados

Medidas del servidor **[Verificado]** salvo donde se indica:

1. **La reserva y el cobro son exactos y acotados.** Antes de llamar al proveedor se reserva el coste máximo; si no cabe,
   no se llama ni se cobra. Al terminar se cobra el coste real y se libera el resto. Lo que falla o se rechaza no se
   cobra.
2. **Tope duro por operación** (`maxCostMicro`): con operaciones propias de 0,5 créditos, una descripción nunca puede
   reservar más que eso.
3. **`maxOutputTokens` opcional por petición** **[En la rama 002]**: la app puede pedir una salida aún más corta (p. ej. 60
   tokens); no puede superar el máximo de la operación (`400 VALIDATION_ERROR`, `details.field = "maxOutputTokens"`).
4. **La respuesta informa del coste**: `chargedMicro` y el saldo resumido (`balance`) en cada `200`; además
   `usage: { inputTokens, outputTokens }` **[En la rama 002]**. La app puede mostrar lo gastado en cada descripción.
5. **Idempotencia**: una `Idempotency-Key` nueva por acción y la misma al reintentar evita cobrar dos veces
   (`api-v1.md`, 1.6).

Medidas recomendadas **en la app** (decisiones de producto de Secretario):

- **No generar descripciones sin acción explícita**: un botón «Generar descripción» o una opción activable
  «Descripciones automáticas», desactivada por defecto, que avise «Usa créditos» y muestre el coste aproximado.
- **No regenerar en cada pulsación de tecla ni al abrir listas**: solo al guardar un prompt o texto rápido nuevo o
  modificado, y una vez por contenido.
- **Leer `GET /app/status`** al abrir: `operations.<clave>.maxCostMicro` y `pricing` **[En la rama 002]** permiten mostrar
  «costará como máximo X créditos» sin llamar a la IA.
- **Comprobar `GET /me`** antes de una descripción automática y no lanzarla si `availableMicro` es bajo; `GET /me` trae
  también `lowBalanceThresholdMicro` (el aviso de saldo bajo del usuario).
- **Degradar con elegancia**: ante `402 INSUFFICIENT_BALANCE` mostrar «Sin saldo para describir» y dejar la descripción
  vacía; nunca bloquear el guardado del prompt por esto.

---

## 4. Compra y actualización de créditos

### 4.1 URL definitivas

**[Verificado]** (`apps/service.ts`, función de estado público): `GET /app/status` publica, sin sesión, estas URL
absolutas en `links`. **Usa siempre las de `links`, no las construyas a mano**: así, si cambian, la app lo sigue sin
actualizarse.

| Para qué                   | Campo de `links`                    | Ruta actual en la web                        |
| -------------------------- | ----------------------------------- | -------------------------------------------- |
| Registro                   | `register`                          | `/registro?app=secretario`                   |
| Recuperación de contraseña | `forgotPassword`                    | `/recuperar`                                 |
| Inicio de sesión web       | `login`                             | `/login`                                     |
| Panel de cuenta            | `panel`                             | `/panel`                                     |
| Gestión de cuenta (datos)  | `account`                           | `/panel/perfil`                              |
| Movimientos                | `movements`                         | `/panel/movimientos`                         |
| Consumo                    | `usage`                             | `/panel/consumo`                             |
| Compra de créditos         | `buyCredits`                        | `/panel/comprar`                             |
| Precios orientativos       | `prices`                            | `/precios`                                   |
| Términos, privacidad y uso | `terms`, `privacy`, `acceptableUse` | `/terminos`, `/privacidad`, `/uso-aceptable` |

Existen en la web y **no se publican en `links`** (la ruta es la real **[Verificado]** en `src/routes`; no son parte del contrato
de la API y podrían cambiar):

| Para qué                   | Ruta en la web                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| Gestión de cuenta          | `/panel/sesiones` (sesiones), `/panel/facturas`, `/panel/apps`                                            |
| Compra con paquete elegido | `/panel/comprar?paquete=<id>` (los ids sembrados son `pck_seed_5eur`, `pck_seed_10eur`, `pck_seed_25eur`) |

**[Hecho el 2026-12-20, decidido por el propietario]**: `login`, `movements`, `usage` y `account` ya se publican en `links` de
`GET /app/status` (cambio aditivo; `schemaVersion` sigue en 1), para que Secretario los abra sin construir URL.

**Importante**: la sesión de la web (cookie) y el token de la API **son independientes**. Abrir `/panel` en el navegador
pide iniciar sesión en la web; el token de Secretario no sirve ahí, y la API no lee cookies.

### 4.2 Compra completada

**[Verificado]**: **no existe ninguna notificación** de compra completada hacia la app (ni _webhook_ ni _push_). El
mecanismo es la lectura:

1. El usuario pulsa «Comprar créditos» y la app abre `links.buyCredits` en el navegador.
2. Al volver a la app (evento de foco de la ventana, o un botón «Actualizar saldo»), la app llama a **`GET /me`**
   (con Bearer, `X-App-Id` y `X-App-Version`).
3. Lee de `balance`: `availableMicro` (lo gastable ahora), `totalMicro`, `paidMicro` (créditos comprados),
   `freeMicro` y `debtMicro`; y de la raíz, `hasRealPurchase` (pasa a `true` tras la primera compra real).

No llames a `/me` en bucle: basta con hacerlo al abrir la app, tras volver del navegador y tras operaciones relevantes
(las respuestas de `/ai/*` ya traen el saldo resumido en `balance`). **[No verificado]**: el tiempo que tarda el saldo
en reflejar un pago real desde que la pasarela lo confirma; en la instancia de pruebas el pago es simulado.

---

## 5. Sincronización

**Sí**: `GET /sync`, `PUT /sync` y `GET /defaults` están pensados para sustituir una sincronización propia como la de
Firebase, **con la fusión a cargo de la app**. Todo lo siguiente **[Verificado]** en `api-v1.md` (E10–E12, 1.2) y en
`apps/defaults.ts` (`SECRETARIO_SYNC_SCHEMA`).

### 5.1 Esquema de Secretario

El documento es el de la app y el usuario de la sesión. Categorías declaradas (cualquier otra, o una forma incorrecta,
da `400 VALIDATION_ERROR`):

| Categoría            | Estrategia | Detalle                                                                                                                                                                                                                  |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `customReplacements` | `items`    | Lista de elementos con clave `from` y marcas de borrado (`tombstones`); vida de las marcas: 30 días                                                                                                                      |
| `coreReplacements`   | `block`    | Bloque único `{ value, updatedAt }`                                                                                                                                                                                      |
| `quickTexts`         | `block`    | Bloque único `{ value, updatedAt }`                                                                                                                                                                                      |
| `prompts`            | `block`    | Bloque único `{ value, updatedAt }`; marcado como categoría con datos personales (afecta a copiar a predeterminados)                                                                                                     |
| `preferences`        | `keyed`    | Claves fijas, cada una `{ value, updatedAt }`: `communicationStyle`, `messageType`, `language`, `targetPersons`, `processWithLLM`, `autoCopy`, `fixAuto`, `markdownMode`, `translationTargetLanguage`, `themePreference` |

Formas de cada estrategia (`api-v1.md`, E10): `items` con `items[]` y `tombstones[]`; `block` con `{ value, updatedAt }`;
`keyed` con `{ <clave>: { value, updatedAt } }`. `updatedAt` en **milisegundos desde 1970**.

### 5.2 Lecturas, escritura y conflictos

- `GET /sync` → `{ revision, data }`. La primera lectura **siembra** el documento con los valores predeterminados vigentes,
  con `revision = 1` y todos los `updatedAt = 0`.
- `PUT /sync` **sustituye el documento entero**. Exige `If-Match: <revision>` (solo dígitos); sin cabecera,
  `400 VALIDATION_ERROR` (`details.field = "If-Match"`). Respuesta: `{ revision }` (la anterior + 1).
- **Conflicto**: si la revisión ya no es la actual, `412 SYNC_CONFLICT`. Dos escrituras con la misma revisión: una gana
  y la otra recibe `412`; nunca se pierde una escritura. **La app relee, fusiona y reintenta.** El servidor no fusiona.
- **Regla de la poda** (obligatoria en el cliente): cada noche se eliminan las marcas de borrado de más de 30 días. Si la
  última sincronización correcta de un documento fue hace más de 30 días (`tombstone_ttl_days`), la app **descarta su
  copia local**, pide `GET /sync`, adopta el documento completo y solo después vuelve a fusionar y a escribir.
- `GET /defaults` → `{ data }` con la misma forma que `/sync` y sin `revision`. Sirve para «Restaurar valores
  predeterminados» y funciona **aunque haya mantenimiento o documentos pendientes**. `/sync`, en cambio, da
  `503 MAINTENANCE` en mantenimiento y `403 TERMS_ACCEPTANCE_REQUIRED` con documentos pendientes.

### 5.3 Límites

- Tamaño del documento serializado ≤ **1 024 KB** por defecto (`max_sync_doc_kb`); más → `413 PAYLOAD_TOO_LARGE`.
- Los cuerpos de `/sync` **nunca se registran ni se guardan en logs**.
- Los valores se validan contra el esquema; no hay límite de número de elementos declarado más allá del tamaño total
  **[No verificado]**.

### 5.4 Pendiente

**[Decide el propietario]**: los **valores predeterminados** de Secretario (reemplazos básicos, textos rápidos, prompts y
preferencias de partida) deben cargarse desde el panel de administración (`/admin/apps/secretario/predeterminados`).
En la instancia de pruebas sembrada, `GET /defaults` devuelve `{ "data": {} }` (`docs/guia-agente-pruebas-api.md`, 5.7,
**[Verificado]**): **hasta que se carguen, una cuenta nueva empieza con un documento vacío**. Conviene decidir quién y
cuándo los carga antes del lanzamiento.

---

## 6. Entorno de integración

**[Verificado]** en `docs/guia-agente-pruebas-api.md` (comprobado el 2026-12-19) y en el código: no hay un entorno de
pruebas público, pero puedes levantar **tu propia instancia local con simuladores**, sin proveedores reales y **sin coste**.
No necesitas claves privadas de proveedores ni credenciales de producción.

### 6.1 Montarla

Requisitos: el repositorio `mardomingo-backoffice`, Node 24 y pnpm. Pasos (resumen; el detalle y las variables están en la guía):

1. `pnpm install --frozen-lockfile` y `pnpm build`.
2. Simulador de OpenRouter: `node scripts/perf-mock-openrouter.mjs 4010`. Imprime su URL.
3. Base sembrada: `MOCK_OPENROUTER_URL=<url> node scripts/perf-seed.mjs <ruta/app.db> 3`. Crea la app `secretario`, su operación
   `improve` y cuentas con saldo. La semilla es fija.
4. Arrancar con `APP_ENV=test`, `PAYMENTS_PROVIDER=simulated`, `CAPTCHA_FAKE=true`, `MOCK_OPENROUTER_URL`, `BODY_SIZE_LIMIT=10M`
   y el resto de variables de la guía, y `node build`.
5. Comprobar `GET /api/v1/health` → `200 {"status":"ok"}`.

Las variables `MOCK_*` y `CAPTCHA_FAKE` **solo se admiten en `APP_ENV=test`** (`env-schema.ts`): no pueden activarse en
producción por error.

### 6.2 Usuarios de prueba y saldos

- Cuentas sembradas: `carga1@ejemplo.test`, `carga2@ejemplo.test`… con contraseña `contraseña-carga-123` (no es un secreto: solo
  existe en la base de pruebas) y unos 1 340 créditos cada una. En Git Bash, la `ñ` de la contraseña se envía mal con
  `curl -d`: usa un fichero UTF-8 con `--data-binary @fichero.json`.
- Solo se siembra la operación `improve`; para probar las demás (`translate`, `image-transcription`, `describe_*`…) se crean
  desde el panel de administración local o se amplía la semilla. **No hay operaciones de audio ni de imagen sembradas.**
- Con un administrador local (`ADMIN_EMAIL`) puedes **ajustar saldos** (`/admin/usuarios/<id>/ajuste`), **bloquear cuentas**,
  activar **mantenimiento** y cambiar límites desde el panel.

### 6.3 Reproducir situaciones concretas

| Situación                   | Cómo reproducirla (en la instancia local)                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `402 INSUFFICIENT_BALANCE`  | Ajustar el saldo de la cuenta a 0 o a un valor bajo desde el panel local. (Hay que preparar la cuenta; es la comprobación 20 de la guía, **[Contrato; no ejecutada]**.)                                                                                                |
| Cuenta bloqueada            | Bloquearla desde el panel local: el login da `403 ACCOUNT_BLOCKED` y sus sesiones activas dejan de valer (`401`).                                                                                                                                                      |
| Sesión caducada o revocada  | Hacer `POST /auth/logout` con ese token y volver a usarlo: `401 UNAUTHENTICATED` (comprobación 18, **[Verificado]**).                                                                                                                                                  |
| `426 UPGRADE_REQUIRED`      | Enviar `X-App-Version` menor que la mínima (4.0.0).                                                                                                                                                                                                                    |
| `503 MAINTENANCE`           | Activar mantenimiento desde el panel local; `/app/status` lo informa y `/ai/*` lo rechaza.                                                                                                                                                                             |
| Fallo del proveedor de IA   | `POST /__scenario` al simulador, con cuerpo de texto igual al escenario: `http_500`, `timeout`, `invalid_json`, `moderation`, `truncated`, `no_cost`, `ok`… **[Verificado]** (`tests/mock-servers/openrouter.ts`). Da `PROVIDER_ERROR` o `PROVIDER_TIMEOUT` sin cobro. |
| Idempotencia                | Repetir la misma `Idempotency-Key`: `409 DUPLICATE_REQUEST` y saldo sin cambio (comprobación 9, **[Verificado]**).                                                                                                                                                     |
| Conflicto de sincronización | `PUT /sync` con una revisión antigua: `412 SYNC_CONFLICT` (comprobación 13, **[Verificado]**).                                                                                                                                                                         |

### 6.4 Contrato y ejemplos

- `GET /api/v1/openapi.json` (requiere `X-App-Id` y token): OpenAPI 3.1 generado desde el código; manda si discrepa del texto.
- `docs/api/api-v1.md`: contrato completo con todos los códigos de error y sus `details`.
- `docs/guia-agente-pruebas-api.md`: ejemplos reales de petición y respuesta (sintéticos) y 25 comprobaciones.
- **Pendiente**: un fichero JSON con un ejemplo de respuesta por cada código de error **[No existe hoy]**.

### 6.5 Lo que este entorno no puede comprobar

- La IA real: el simulador responde siempre «Respuesta simulada» con coste fijo; la calidad, los modelos y los costes reales no se
  evalúan.
- Registro y pago reales: se hacen en la web con captcha y pasarela; en la instancia local el captcha es falso y el pago, simulado.
- Audio e imagen, mientras no se creen sus operaciones locales.
- Producción: está cerrada y nada se ha probado contra `backend.mardomingo.com`.

---

## 7. Decisiones que necesitamos del propietario

| N.º | Decisión                                                                                                                               | Recomendación                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | Calendario del inicio de sesión por navegador (spec 003) y prioridad frente a LexVox.                                                  | Fijarlo cuando exista el plan de la spec 003.                                                               |
| 2   | Fecha de apertura de producción y si habrá un entorno de pruebas accesible por Internet (hoy no, ADR 0011).                            | Mantener sin _staging_ y probar con la instancia local.                                                     |
| 3   | Versión mínima definitiva de Secretario (hoy 4.0.0 con comprobación activa).                                                           | Confirmarla antes del lanzamiento.                                                                          |
| 4   | Operaciones que se activan al lanzar (las 11 se siembran inactivas) y los modelos definitivos.                                         | Activar solo las que use la versión publicada.                                                              |
| 5   | Precios definitivos y margen por operación; publicar `pricing` en `/app/status` (requiere precios de modelo en la caché).              | Publicarlos y revisarlos al elegir los modelos.                                                             |
| 6   | Crear `describe_prompt` y `describe_snippet` (claves, temperatura 0,3, salida 80 tokens, tope 0,5 créditos, entrada 4 000 caracteres). | **Decidido** (2026-12-20): valores confirmados; pendiente solo de crearlas en el panel al abrir producción. |
| 7   | ~~Añadir `login`, `movements`, `usage` y `account` a `links` de `GET /app/status`.~~ **Hecho.**                                        | Sí (cambio pequeño y aditivo).                                                                              |
| 8   | Cargar los valores predeterminados de Secretario para `/defaults` y `/sync` (hoy vacíos).                                              | Cargarlos antes del lanzamiento.                                                                            |
| 9   | Confirmar que `welcome_credits = 0` se aplica en la base de producción (la semilla no sobrescribe valores existentes).                 | Comprobarlo en Economía al desplegar.                                                                       |
| 10  | Preparar un fichero de ejemplos de respuesta por código de error para quien integra.                                                   | Sí, junto al contrato de la spec 003.                                                                       |
