# Configuración de LexVox como app cliente de IA

Spec 002 (`specs/002-lexvox-ia-creditos/`), LV-FR-01, LV-FR-02, LV-FR-04. Producción está cerrada (ADR 0011): este procedimiento
se ejecuta primero contra una instancia local con simuladores y solo después, con autorización del propietario, en producción.
**Nada de esto lo crea la semilla**: lo configura el administrador desde el panel y queda auditado.

## 1. Antes de empezar

- La bienvenida a 0 (LV-FR-03) es otra tarea (rama aparte): sin ella, una cuenta nueva recibe créditos de regalo. Comprobar el ajuste
  `welcome_credits` en `/admin/predeterminados` antes de dar de alta la app.
- Los modelos de las 15 operaciones **no están aprobados** todavía: los de abajo son una propuesta de partida; el propietario los
  confirma. Todos deben existir en la caché de modelos (`model_cache`) con su precio, o la operación no publica tarifa (LV-FR-12).

## 2. Ajuste global previo

**Paso de despliegue (decisión del 2026-12-20: no cambia código ni el valor por defecto).** `ai_requests_per_minute` global debe ser
**≥ 120** (valor por defecto: 30): una app no puede superar el global. Subirlo con motivo en `/admin/predeterminados` (queda en la
auditoría) **antes de dar de alta la app `lexvox`**. Afecta a todas las apps hasta que cada una fije el suyo; si se quiere que
Secretario AI conserve 30, se fija ese valor en su propia app tras subir el global.

## 3. Crear la app

En `/admin/apps/nueva`:

| Campo               | Valor                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| Identificador       | `lexvox`                                                                         |
| Nombre              | `LexVox`                                                                         |
| Tipos de cliente    | `desktop`                                                                        |
| Orígenes permitidos | vacío (app de escritorio, sin CORS)                                              |
| `enforce_version`   | desactivado (no hay versión mínima hasta publicar la primera)                    |
| Esquema de sync     | al menos una categoría (el formulario lo exige; LexVox no sincroniza documentos) |

Ajustes propios de la app (pestaña de ajustes de la app):

| Ajuste                   | Valor   | Motivo                                                     |
| ------------------------ | ------- | ---------------------------------------------------------- |
| `ai_requests_per_minute` | 120     | traducción por lotes de un libro                           |
| `max_text_chars`         | 100 000 | capítulos largos (hoy el global es el mismo si no se toca) |
| `max_image_mb`           | 2       | imágenes de visión de hasta 2 MB                           |

## 4. Crear las 15 operaciones

Todas: `kind = chat`, modo **libre** (sin plantilla), activa, `timeoutMs` ≥ 180 000 por intento (el estado publica el total con
reintentos y respaldos), `maxCostMicro` suficiente para el peor caso (la reserva usa entrada real + tope de salida).

Claves: `{translate, glossary, vision, script, layout}_{eco, balanced, max}`.

| Tarea       | Temperatura | `maxOutputTokens` | Imagen de entrada |
| ----------- | ----------- | ----------------- | ----------------- |
| `translate` | 0,2         | 4 000             | no                |
| `glossary`  | 0,2         | 4 000             | no                |
| `vision`    | 0,2         | 4 000             | **sí**            |
| `script`    | 0,7         | 6 000             | no                |
| `layout`    | 0,2         | 4 000             | no                |

Modelo principal y de respaldo (**propuesta de partida; el propietario elige los definitivos en el panel**, decisión del 2026-12-20.
Nada de esta tabla se activa sola: hasta que él los asigne no hay modelo ni precio publicado). Cómo se obtiene el precio publicado de
cada fila: del **más caro entre principal y respaldos** (USD por millón de tokens, de `model_cache`) × tipo de cambio `fx_usd_eur`
(0,92 por defecto) × margen (×2,0 por defecto: global → app → operación) × 1.000 créditos por euro, **redondeado al alza**, por
entrada y por salida. Las columnas de coste y precio se rellenan al elegir los modelos, con las cifras que muestre el panel.

| Operación            | Modelo principal | Respaldo                   | Coste USD/MTok (entrada / salida) | Precio publicado µc/MTok (entrada / salida) |
| -------------------- | ---------------- | -------------------------- | --------------------------------- | ------------------------------------------- |
| `translate_eco`      | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `translate_balanced` | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `translate_max`      | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `glossary_eco`       | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `glossary_balanced`  | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `glossary_max`       | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `vision_eco`         | Mistral Small    | GPT-5.6 Luna (con imagen)  | pendiente de `model_cache`        | pendiente                                   |
| `vision_balanced`    | GPT-5.6 Luna     | Mistral Small (con imagen) | pendiente de `model_cache`        | pendiente                                   |
| `vision_max`         | Claude Haiku 5.5 | GPT-5.6 Luna (con imagen)  | pendiente de `model_cache`        | pendiente                                   |
| `script_eco`         | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `script_balanced`    | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `script_max`         | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `layout_eco`         | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `layout_balanced`    | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `layout_max`         | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |

El respaldo de `vision_*` debe admitir imagen.

**Esfuerzo de razonamiento** (BE-FR-77, decisión del 2026-12-28): se pone en la ficha de cada operación. Con los modelos DeepSeek
V4.1 Flash, `translate_eco` y `layout_eco` van con `none`; `translate_balanced` y `layout_balanced`, con `high`, `maxOutputTokens`
16 000 y `maxCostMicro` 9 000 000. El razonamiento cuenta dentro del tope de salida y se cobra como salida. Si la app envía su
propio `maxOutputTokens` en la petición, ese es el tope que incluye el razonamiento.

## 5. Comprobaciones

Equivalen a `quickstart.md`, fase 1:

1. `GET /api/v1/app/status` con `X-App-Id: lexvox` → 200 con las 15 operaciones, su `timeoutMs`, `kind: "chat"`, `supportsImageInput`
   solo en `vision_*`, los `limits` de la app y, con precios en la caché, el bloque `pricing`.
2. Registrar y verificar una cuenta: el saldo es 0 (cuando LV-FR-03 esté integrada) y `GET /me` no muestra bolsa de bienvenida.
3. Entrar con la misma cuenta desde `lexvox` y desde `secretario`: mismo saldo.

## 6. Resultado de la ejecución local (T010)

- **Comprobado** (pruebas automáticas contra SQLite real, no contra el panel): las 15 claves, su tipo y modo, temperaturas, imagen solo
  en visión, tiempo ≥ 180 s, límites y tarifa derivados (`src/lib/server/api/app-status.int.test.ts`), y el login de la misma cuenta
  desde las dos apps (`src/lib/server/features/accounts/lexvox-login.int.test.ts`).
- **No verificado**: los pasos del panel de administración recorridos a mano en una instancia local; el saldo 0 de una cuenta nueva
  (depende de LV-FR-03); los modelos reales y su precio en `model_cache`.

## 7. Voz (fase 3: `POST /ai/speech`)

> **Cambio del 2026-12-20 ([ADR 0014](../adr/0014-voz-solo-con-gemini-openai-obsoleto.md))**: la voz usa **solo Gemini**
> (`gemini-3.8-flash-lite-tts` en `speech_eco`, `gemini-3.8-flash-tts` en `speech_balanced` y `speech_max`, ambos verificados con la clave real).
> El nombre del modelo es el de Google; también se admite con el prefijo `google/` de OpenRouter, que el servidor quita.
> Se cambia en la ficha de la operación, tarjeta «Modelo» (desde el 2027-01-01). No se comprueba que Google lo sirva: haz una prueba de voz después.
> OpenAI retira `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` el 2027-01-06 y su reemplazo (`gpt-realtime-2.1-mini`) usa la API Realtime, que no está
> implementada. Donde esta sección habla de OpenAI o de una voz de 4.000 caracteres, es histórico: no se da de alta ninguna operación con OpenAI.

Spec 002, LV-FR-14 a LV-FR-18; ADR 0012. Todo lo de esta sección es **código nuevo sin verificar con los proveedores reales**: los
adaptadores de Gemini y de OpenAI se probaron con `fetch` simulado y con el simulador de síntesis. Antes de activar nada en
producción, el propietario ejecuta `scripts/verify-speech-providers.mjs` con sus claves (ver 7.4).

### 7.1 Claves y ajustes

- Variables de entorno (opcionales, sin ellas el proveedor figura como no configurado y sus operaciones responden `PROVIDER_ERROR`
  sin cobro y sin reservar): `GEMINI_API_KEY` y `OPENAI_API_KEY`, en `.env.example` y en las variables de Coolify.
- Ajustes globales (`/admin/predeterminados`, Economía): `tts_gemini_price_per_1k_chars_usd` (partida 40.000 µUSD desde el 2026-12-20: cubre la tarifa de Flash-Lite de enero de 2027 (≈ 36.600), sin verificar la de Flash TTS) y
  `tts_openai_price_per_1k_chars_usd` (partida 15.000 µUSD), y las comisiones `provider_fee_pct_gemini` y `provider_fee_pct_openai`
  (partida 0). **Los importes de partida son una estimación sin verificar**: ajustarlos a la tarifa vigente de cada proveedor antes
  de activar las operaciones.
- **OpenAI**: la documentación del proveedor marca `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` como obsoletos con apagado previsto el
  **2027-01-06**. Elegir un modelo vigente al configurar la operación.

### 7.2 Crear las operaciones de voz

En `/admin/apps/lexvox`, «Nueva operación», tipo **Voz**, con el modelo del proveedor (sin prefijo; el proveedor va en la
configuración) y la **configuración de voz** en JSON:

```json
{
	"provider": "gemini",
	"maxSpeakers": 2,
	"maxTurnsPerRequest": 12,
	"maxCharsPerRequest": 2500,
	"supportsSpeed": false,
	"sampleRate": 24000,
	"languages": ["es", "en"]
}
```

Propuesta de partida (la elige el propietario): `speech_eco` y `speech_max` sobre el proveedor y el modelo que decida para cada
nivel; el de dos voces es Gemini (`maxSpeakers: 2`) y el de una voz, OpenAI (`maxSpeakers: 1`, `maxCharsPerRequest: 4000`,
`supportsSpeed: true`). Las operaciones se crean inactivas: activarlas solo cuando el modelo y la tarifa estén aprobados.

**Margen de la voz (decisión del propietario, 2026-12-20)**: las tres operaciones de voz llevan un margen propio de **1,5** (en el campo de
margen de la operación, que sustituye al `margin_global` de 2,0), de modo que el precio al usuario es el coste × 1,5. Con las tarifas de 7.6, un
podcast de 100.000 caracteres queda en torno a 2,3–3,0 USD. Revisarlo cuando suba la tarifa de Gemini el 2027-01-01.

### 7.3 Límite real de tiempo y tamaño de la respuesta (T048)

Medido en local con el simulador de síntesis (que habla a 15 caracteres por segundo, ritmo parecido al real) y el flujo completo
contra SQLite, sin red ni proxy:

| Caracteres | Duración del audio | PCM    | JSON de la respuesta (base64) | Tiempo del servidor |
| ---------: | -----------------: | ------ | ----------------------------- | ------------------- |
|      1.000 |               67 s | 3,2 MB | 4,3 MB                        | 0,1 s               |
|      2.500 |              167 s | 8,0 MB | 10,7 MB                       | 0,2 s               |
|      3.000 |              200 s | 9,6 MB | 12,8 MB                       | 0,2 s               |

Con 2.500 caracteres (el límite de Gemini en el ADR) la respuesta ronda los **10,7 MB**; con 4.000 (el de OpenAI), unos 17 MB. El
formato PCM de 24 kHz es el que fija el tamaño (48.000 bytes por segundo, 64.000 en base64): no se comprime.

- **Tiempo con el proveedor**: no medido. La operación tiene su propio `timeoutMs` (recomendado ≥ 120 s para voz); el servidor
  reintenta una vez un fallo transitorio si queda margen.
- **Proxy de Coolify (Traefik/NPM)**: **no verificado**. Hay que probar en producción cerrada que una respuesta de unos 11 a 17 MB no
  se corta por tamaño ni por tiempo (`proxy_read_timeout`, límite de cuerpo de respuesta). Si se corta, la salida es reducir
  `maxCharsPerRequest` (cada 1.000 caracteres son ≈ 4,3 MB) o pasar a un formato comprimido, que es un cambio de contrato.

### 7.4 Verificar los proveedores reales

El propietario, con sus claves en su `.env` local (el asistente nunca lo lee):

```sh
node --env-file=.env scripts/verify-speech-providers.mjs --gemini-model <modelo> --openai-model <modelo>
```

Imprime solo estado HTTP, bytes, duración y si el audio es plausible; nunca la clave, el texto, el audio ni el mensaje del
proveedor. Cada llamada cuesta unos céntimos. Hasta que no salga `OK` en los dos, los adaptadores figuran como **no verificados**.

### 7.5 Peticiones por minuto

LexVox necesita `ai_requests_per_minute` **≥ 120** (ver 2): una app no puede superar el global. No se cambia por código; es un paso
de la puesta en marcha, con motivo, en `/admin/predeterminados`. Una síntesis larga ocupa una ranura de concurrencia (la misma
que la transcripción, `max_concurrent_transcriptions`): con el valor por defecto, una cuenta no puede tener dos a la vez.

### 7.6 Tarifas de los proveedores de voz (consultadas el 2026-12-20)

Consultadas en la documentación oficial; **no** se ha cambiado ningún ajuste de cobro. Equivalencia a 1.000 caracteres con 15 caracteres
por segundo de audio en español (2.500 caracteres ≈ 167 s, medido en el simulador; **la cifra real de cada proveedor no está medida**).

| Proveedor y modelo                                                         | Tarifa oficial                                                                                                                                                    | Equivalente por 1.000 caracteres                                       | Ajuste actual                                                |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| Gemini 3.8 Flash-Lite TTS (nivel «Priority», de pago)                      | entrada de texto 0,90 USD/M tokens y salida de audio 10,80 USD/M tokens hasta el 2026-12-31; **1,80 y 21,60 USD/M desde el 2027-01-01**; el audio son 25 tokens/s | ≈ 0,0183 USD hasta el 2026-12-31; **≈ 0,0366 USD desde el 2027-01-01** | `tts_gemini_price_per_1k_chars_usd` = 20.000 µUSD            |
| Gemini 3.8 Flash TTS (el modelo probado con `verify-speech-providers.mjs`) | **No verificada**: la consulta solo devolvió la tabla de Flash-Lite. Hay que mirar la página de precios                                                           | sin calcular                                                           | igual que arriba                                             |
| OpenAI `tts-1`                                                             | 15,00 USD por millón de caracteres                                                                                                                                | 0,015 USD                                                              | `tts_openai_price_per_1k_chars_usd` = 15.000 µUSD (coincide) |
| OpenAI `tts-1-hd`                                                          | 30,00 USD por millón de caracteres                                                                                                                                | 0,030 USD                                                              | no coincide                                                  |
| OpenAI `gpt-4o-mini-tts` (el modelo probado)                               | texto 0,60 USD/M tokens y audio 12,00 USD/M tokens; **tokens de audio por segundo no consultados**                                                                | sin calcular                                                           | 15.000 µUSD, **no comprobado**                               |

Fuentes: <https://ai.google.dev/gemini-api/docs/pricing> y <https://developers.openai.com/api/docs/pricing>.

Qué cambiar y cuándo (decisiones de Economía, no de código):

- **Antes del 2027-01-01**: la tarifa de Gemini Flash-Lite se duplica. Si activas `speech_*` con Gemini, el ajuste de 20.000 µUSD quedaría por
  debajo del coste real desde esa fecha. Hay que revisarla en cuanto cambie.
- El ajuste de OpenAI es correcto para `tts-1`; para `gpt-4o-mini-tts` hay que medir los tokens de audio por segundo.
- `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` figuran como obsoletos con apagado previsto el 2027-01-06: decidir el modelo antes de activar.
- El precio al usuario es el coste × el margen (`margin_global`, hoy **2,0**, o el margen propio de la operación); no lo fija la comisión del
  proveedor. `provider_fee_pct_gemini` y `provider_fee_pct_openai` (0) son el recargo que el propio proveedor añadiría al coste, y las dos
  APIs directas no lo cobran. Con 2,0, un podcast de 100.000 caracteres cuesta al usuario unos 3–4 USD frente a 1,5–2 USD de coste.

## 8. Alta local con script (solo pruebas; no es para producción)

`scripts/seed-lexvox-local.mjs` (`pnpm lexvox:seed`) da de alta la app `lexvox` y sus 18 operaciones en una base SQLite **local**, para probar
LexVox contra una instancia real con simuladores sin recorrer el panel a mano. Usa los mismos servicios que el panel (`apps/index.ts`):
valida y audita igual que un alta manual, con los valores de las secciones 3, 4 y 7.2 y el margen 1,5 de la voz.

```bash
pnpm build                                  # una vez: genera src/lib/paraglide, que el script necesita
pnpm lexvox:seed --db data/lexvox-local.db --migrate --activate --with-users
```

| Opción         | Efecto                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `--db <ruta>`  | Base local. **Obligatoria**: sin ella no hace nada. Sin `--migrate` debe existir y estar migrada.                          |
| `--migrate`    | Crea la base si falta, aplica `drizzle/` y los datos iniciales (como al arrancar la app).                                  |
| `--activate`   | Las operaciones nuevas nacen **activas** (para simuladores). Sin ella nacen inactivas.                                     |
| `--with-users` | Tres cuentas verificadas con saldo 0, bajo (0,5 créditos) y normal (1 000 créditos); contraseña de prueba solo en la base. |

Garantías: se niega a ejecutarse con `APP_ENV=production`; es **idempotente** (lo que ya existe no se duplica ni se modifica, tampoco se activa);
sube `ai_requests_per_minute` global a 120 si es menor; solo imprime un resumen JSON, sin secretos. Prueba: `tests/scripts/seed-lexvox-local.test.ts`.

Límites: los modelos son la propuesta de la sección 4, sin precio en `model_cache` (el estado público no publicará tarifa hasta cargarlo o
usar el simulador de OpenRouter con `perf:seed`); la voz usa los modelos `gpt-4o-mini-tts` y `gemini-3.8-flash-tts`; no sustituye al alta
real en el panel, que debe hacer el propietario con sus modelos y precios aprobados.

### 8.1 Probar el cargo conocido y el límite por petición (spec 008)

Contra esa instancia local con simuladores:

| Qué forzar                           | Cómo                                                                                                            |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `supportsMaxChargeMicro`             | `GET /api/v1/app/status` con `X-App-Id: lexvox`.                                                                |
| `413 CHARGE_LIMIT_EXCEEDED`          | Enviar `maxChargeMicro: 1` (en transcripción, campo del formulario). `details.estimatedMicro` dice cuánto pide. |
| `409 DUPLICATE_REQUEST` con el cargo | Repetir una petición entregada con la misma `Idempotency-Key`.                                                  |
| `originalChargedMicro`               | Cerrar la conexión después de que responda el simulador y repetir con la misma clave.                           |

Contra un servidor **anterior**: chat, imagen y voz responden `400` (`field: "body"`) si reciben `maxChargeMicro`; la
transcripción lo ignora. Por eso la app consulta el indicador antes de enviarlo.

## 9. Antes de la apertura del 2026-12-29

Lista de lo que depende del propietario o de quien administre el servidor, por orden. Nada de esto se ha hecho en producción.

1. `welcome_credits` a 0 **en la base de producción** (la semilla no sobrescribe un valor existente) y `ai_requests_per_minute` ≥ 120 (sección 2).
2. Tarifa de Gemini en Economía: la de Flash-Lite se **duplica el 2027-01-01** (sección 7.6). Decidir si se fija ya el valor de enero (≈ 40.000 µUSD
   por 1.000 caracteres) para no tener que repreciar tres días después de abrir.
3. Alta de la app `lexvox` y sus 18 operaciones, con los modelos que elijas (secciones 3 y 7.2), el margen de 1,5 de la voz y todo **inactivo hasta
   comprobar**; las dos de Secretario (`describe_prompt`, `describe_snippet`) en su app.
4. Claves reales de proveedores en Coolify (plantilla en `docs/operaciones/produccion.env.example`; `OPENROUTER_API_KEY`, `GEMINI_API_KEY`); `OPENAI_API_KEY` ya no hace falta para voz (ADR 0014).
5. Documentos legales (cuatro borradores sin publicar) y la decisión de Q-07 revisada por un abogado; Q-09 sin responder.
6. Verificación de privacidad del proxy, OpenObserve y Litestream (T052) y de las condiciones de pago de Gemini y OpenRouter (T053): **sin hacer**.
7. Acceso a producción: solo con la guía `docs/operaciones/puesta-en-produccion.md` (fichero tuyo, aún sin versionar).
8. Si Secretario debe entrar con el navegador (spec 003) antes de abrir: sigue en implementación; sin ella, Secretario usa email y contraseña.
