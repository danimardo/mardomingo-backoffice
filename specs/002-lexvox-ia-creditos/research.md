# Research: LexVox como app cliente de IA con créditos

**Fecha**: 2026-12-19 · **Spec**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md)

Resuelve las dudas del plan. Cada decisión indica qué se comprobó en el código (rama `002-lexvox-ia-creditos`) y qué **no** está verificado.

## D-01 · Tope de salida por petición (LV-FR-05)

- **Hecho**: `chat` ya reserva con `estimateChatMicroUsd({ charCount, imageCount, maxOutputTokens: eop.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS })` y pasa `maxTokens: eop.maxOutputTokens` al proveedor (`ai/service.ts` líneas ≈ 499 y 571). El tope es **de la operación**, no de la petición.
- **Decisión**: `maxOutputTokens` opcional en el cuerpo (entero positivo). Tope efectivo = `min(petición, operación)`; sin valor, el de la operación. Un valor mayor que el de la operación → `400 VALIDATION_ERROR` (`field: maxOutputTokens`), no se recorta en silencio. El tope efectivo se usa en la reserva **y** como `max_tokens` del proveedor, para que el cobro real no supere la reserva. Función pura en `ai/domain/output-cap.ts`.
- **Alternativas**: recortar en silencio (descartada: oculta errores del cliente); permitir superar el de la operación (descartada: rompe `OPERATION_TOO_EXPENSIVE`).
- **Marca publicada**: cada operación expone `supportsMaxOutputTokens` (B-15). En esta fase es `true` en `chat` y `false` en `transcription` e `image`.

## D-02 · Contenido rechazado (LV-FR-07) — **decisión del propietario pendiente**

- **Hecho**: hoy la moderación del proveedor marca la operación (`flagged`) y responde `PROVIDER_ERROR` genérico, sin cobro (`settleFlagged`, BE-FR-82). Los clientes actuales (Secretario AI) ven `502 PROVIDER_ERROR`.
- **Decisión de partida (la de la spec)**: código nuevo `CONTENT_REJECTED` (HTTP 422, sin cobro, sin revelar proveedor) para **todas las apps**. Los tests y `Historias.md` BE-FR-82 CA se enmiendan.
- **Riesgo**: es un cambio visible para clientes existentes. Si Secretario AI trata `PROVIDER_ERROR` como «reintentable», pasaría a recibir un 422 no reintentable (más correcto, pero distinto).
- **Alternativa conservadora**: mantener `PROVIDER_ERROR` y añadir `details.retryable: false` (compatible con cualquier cliente). Cuesta lo mismo y no rompe nada.
- **Recomendación**: implementar el código nuevo **solo si el propietario confirma** que Secretario AI no depende del 502; si no, usar la alternativa. La tarea de código queda parametrizada por esa decisión. Mientras no se decida, el plan asume la alternativa conservadora para no bloquear.

## D-03 · Detalle de `INSUFFICIENT_BALANCE` (LV-FR-06)

- **Hecho**: `credits.reserve` devuelve `{ ok:false, reason: 'debt_open' | 'insufficient_balance' | 'daily_free_limit', requiredMicro?, availableMicro? }` y `ai` solo mapea `requiredMicro`/`availableMicro`.
- **Decisión**: ampliar el **resultado** de `credits.reserve` (dueña del saldo) con `totalMicro`, `reservedMicro`, `debtMicro`, y que `ai` componga `details.reason`:
  - `debt` si `debt_open` (hay deuda);
  - `reserve` si `totalMicro >= requiredMicro` pero `availableMicro < requiredMicro` (el saldo existe pero está reservado por otras peticiones);
  - `balance` en el resto.
    Función pura `balanceReasonOf` en `credits/domain/` (no en `ai`: solo `credits` entiende su saldo).
- **Compatibilidad**: se añaden campos a `details`; `requiredMicro` y `availableMicro` se mantienen.

## D-04 · `413` con detalle (LV-FR-08)

- **Hecho**: `domain/chat-input.ts` ya distingue `PAYLOAD_TOO_LARGE` (campo `messages`) y usa los límites por app `max_text_chars`, `max_image_mb`.
- **Decisión**: añadir `details.maxChars` o `details.maxMb` con el valor efectivo de la app. Sin cambios de código HTTP.

## D-05 · `usage` en la respuesta (LV-FR-09)

- **Hecho**: el resultado del proveedor ya trae los tokens usados (se usan para liquidar).
- **Decisión**: campo opcional `usage: { inputTokens, outputTokens }` en chat y `usage: { characters }` en voz. No revela modelo. Para `transcription` e `image` se deja fuera (no pedido).
- **No verificado**: que el proveedor devuelva siempre tokens de entrada; si falta, se omite `usage` en lugar de inventarlo.

## D-06 · `Retry-After` (LV-FR-10)

- **Hecho**: `appErrorResponse` emite `Retry-After` solo cuando `details.retryAfterSeconds` existe (429, bloqueo de login).
- **Decisión (valores conservadores, fijos y configurables en código)**: `REQUEST_IN_PROGRESS` → 2 s; `MAINTENANCE`, `SERVICE_LIMITED`, `APP_DISABLED` → 300 s. Si `MAINTENANCE` trae fin previsto, se usa el menor entre el tiempo restante y 300 s. La cabecera se añade en `api/errors.ts` (un solo punto); `details.retryAfterSeconds` se incluye por simetría con los 429.
- **Alternativa**: calcular hasta medianoche para `SERVICE_LIMITED`: descartada por complejidad y poco valor (LexVox sondea cada pocos minutos).

## D-07 · Precios publicados como tarifa derivada (LV-FR-11, LV-FR-12)

- **Hecho**: el cobro es `chargeFor(pricing, { appId, operationKey, costMicroUsd, provider })` con margen (global → app → operación) y tipo de cambio; el precio por token de cada modelo está en la tabla de precios del catálogo (`pricesOf` en `ai`). `apps` (3) no puede importar `pricing` (5) ni `ai` (12).
- **Decisión**: la **ruta** `/app/status` compone: lee las operaciones y límites de `apps`, pide a `ai` el precio por token de los modelos asignados y se lo pasa a una función pública de `pricing` (`publishedTariffOf`). La tarifa de una operación es la del **modelo más caro entre el principal y los respaldos** (como la reserva), por millón de tokens de entrada y de salida, convertida a micro-créditos con el margen vigente y **redondeada al alza**; `minChargeMicro` si la operación lo tiene.
- **Garantía**: prueba de propiedad en `pricing/domain/tariff.test.ts` y de integración: para cualquier consumo real, `chargedMicro ≤ tarifa × consumo + redondeo (1 µc)`. Si `chargeFor` no es lineal (p. ej. un cargo mínimo), la tarifa publica ese mínimo.
- **Versión**: `pricing.version` es un hash corto estable de la tabla publicada (cambia solo si cambia un precio). Sin reloj: se evita una marca de tiempo que cambiaría sin que cambie nada.
- **Visibilidad**: es público para una app conocida (`X-App-Id`), como los tiempos. Revela precio por token, no modelo ni proveedor. Se acepta.
- **No verificado**: que el precio por token del modelo esté siempre disponible (modelos sin precio en el catálogo). En ese caso la operación se omite del bloque `pricing` y se registra una alerta; no se publica un precio inventado.

## D-08 · Voz: arquitectura (LV-FR-14..17) — solo planificada

- **Hecho**: adaptadores existentes `openrouter` y `mistral` (transcripción), `ffmpeg` (conversión) y `ffprobe` (duración); `app_operations.kind` tiene `CHECK` con `chat|transcription|image`; la configuración específica del tipo vive en columnas/JSON (`transcription_config`, `capabilities`).
- **Decisiones**:
  1. Nuevo tipo `speech` (migración de `CHECK`, ver `data-model.md`). Capacidades por operación en `capabilities` JSON (`maxSpeakers`, `maxCharsPerRequest`, `maxTurnsPerRequest`, `supportsSpeed`, `sampleRate`, `languages`), validadas con Zod en `apps/json-schemas.ts`.
  2. Puerto `SpeechSynthesizer` (`synthesize({ turns, voices, speed, language }) → { pcm | wav, sampleRate }`) con `gemini-tts` y `openai-tts` + `fake.ts`. Qué proveedor sirve a cada nivel lo decide el panel (modelo/proveedor de la operación).
  3. **Catálogo de voces en código** (`ai/domain/voices.ts`): `id` propio estable (`v01`…), nombre, descripción y, por proveedor, el identificador real. Retirar una voz = marcarla `retired`. Se descarta una tabla y panel por ahora: solo cambia el propietario, con despliegue (decisión acotada; revisable). Los 30 + 9 nombres iniciales los aporta LexVox.
  4. Salida PCM 16 bits mono 24 kHz: si el proveedor devuelve otro formato, `ffmpeg` convierte. Validación pura `audio-check.ts`: no vacío, duración plausible (`caracteres/40 … caracteres/3 + 3` s) y no silencio (energía RMS mínima). Falla → `PROVIDER_ERROR` sin cobro.
  5. Cobro por caracteres: precio por 1 000 caracteres por proveedor, ajustes globales nuevos en `app_settings` (`tts_*_price_per_1k_chars_usd`), igual que `voxtral_price_per_minute_usd`. La reserva usa los caracteres reales del cuerpo.
  6. La respuesta lleva el audio en base64 en el cuerpo (como pide la spec); D-03 de LexVox (binario/FLAC) queda **fuera de alcance**.
- **No verificado**: precios y condiciones de privacidad vigentes de ambos proveedores; formatos de salida reales; límites reales de tamaño de respuesta del proxy de Coolify (la respuesta puede pesar ≈ 11,5 MB).

## D-09 · Estado público y versionado (LV-FR-11, B-15)

- **Hecho**: `appStatusOf` devuelve `limits: { maxAudioSeconds }` y `operations: { <clave>: { timeoutMs } }` entre otros campos.
- **Decisión (supuesto 2 de la spec)**: añadir `schemaVersion: 1` y solo campos **opcionales** nuevos. Forma en `contracts/api-v1-delta.md`. No se crea `extensions` ni cabecera de versión.
- **Compatibilidad**: el contrato test de OpenAPI valida la forma; se añade un test que comprueba que **todos los campos anteriores siguen presentes y con el mismo tipo**.

## D-10 · Saldo de bienvenida a 0 (LV-FR-03)

- **Hecho**: `welcome_credits` es un ajuste global (`Micro`); `credits.grantWelcome` lo lee y crea una bolsa «welcome» con ese importe. La web tiene el flujo `/panel/bienvenida` y textos que prometen créditos de bienvenida.
- **Decisión**: la fase 1 pone el ajuste a 0 desde el panel. **No hay certeza** de que `applyWelcome` con importe 0 se comporte bien (podría crear una bolsa vacía con movimiento de 0 o fallar una restricción). Es la **primera tarea de la fase 1** (prueba de integración con `welcome_credits = 0`); si hace falta, se ajusta `credits` para que con 0 no se cree bolsa y el panel muestre «sin bolsa de bienvenida». Textos y borradores legales se revisan después (T de la fase 1) y los legales se dejan como diff para aprobar antes de publicar.

## D-11 · Orden de comprobaciones y concurrencia (supuestos 1 y 3)

- **Decisión**: se mantiene el orden actual (el freno global antes del saldo) y no se añade límite de peticiones en vuelo. `limits.maxConcurrent` se publica como `null` («sin límite») mientras no exista uno. Se documenta en `docs/api/` que una cuenta sin compras y con freno activo puede recibir `SERVICE_LIMITED` antes que `INSUFFICIENT_BALANCE`.
- **No verificado**: que no exista un límite de concurrencia de chat en el proveedor de IA ni en el proxy; `concurrency.int.test.ts` solo cubre reservas simultáneas.

## D-12 · Privacidad extremo a extremo (LV-FR-19)

- **Hecho**: BE-FR-38 y el test `ai/privacy.int.test.ts` cubren el propio backend; `openrouter` envía `data_collection: 'deny'`.
- **Decisión**: tareas de **verificación documentada** (`docs/operaciones/privacidad-ia.md`): registros del proxy de Coolify/Traefik, de OpenObserve y de Litestream; condiciones de pago de Gemini y OpenAI (no entrenamiento, retención); modelos de respaldo de `lexvox`. Resultado: tabla «cumple / no cumple / no verificado». Un «no cumple» bloquea el lanzamiento. Ampliar `privacy.int.test.ts` para chat con visión y para voz.
- **No verificado hoy**: todo lo anterior salvo el propio backend.

## Decisiones que quedan para el propietario

1. **D-02**: ¿`CONTENT_REJECTED` nuevo para todas las apps o `details.retryable: false`? (el plan asume lo segundo hasta que decida).
2. **Fase 3**: autorizar la implementación de la voz y aportar claves de prueba y los catálogos de voces (30 + 9).
3. **Q-07** (responsable y encargado del tratamiento) y **Q-08** (dirección y fecha de apertura): del propietario; no bloquean el código.
4. Redacción final de los **borradores legales** tras poner la bienvenida a 0.
