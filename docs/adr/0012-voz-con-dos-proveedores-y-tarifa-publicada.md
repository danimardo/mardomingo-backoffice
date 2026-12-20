# 0012 — Voz con dos proveedores y tarifa publicada derivada

- **Estado:** Aceptado (2026-12-20). Propuesto el 2026-12-19; el propietario lo aprobó tal cual el 2026-12-20, con la fase 3 de `specs/002-lexvox-ia-creditos/` implementada y probada con simuladores y con ambos proveedores reales (una voz).

## Contexto

LexVox (segunda app cliente) necesita texto → voz con créditos y conocer los precios antes de lanzar un trabajo. Hoy el backend solo tiene chat, transcripción e imagen, y los precios solo se publican como «costes orientativos» para personas (`/precios`). LexVox usa dos servicios de voz con capacidades distintas: uno con dos voces por petición (hasta 12 turnos y 2 500 caracteres) y otro con una voz (hasta 4 000 caracteres). El backend no revela el modelo ni el proveedor.

## Decisión

1. **Nuevo tipo de operación `speech`** y endpoint `POST /api/v1/ai/speech`, con la misma tubería que `/ai/chat` (idempotencia, frecuencia, reserva, liquidación, «si falla no se cobra»). Requiere ampliar el `CHECK` de `app_operations.kind` (migración con recreación de tabla en SQLite).
2. **Dos adaptadores de proveedor** tras un puerto `SpeechSynthesizer`, cada uno con su `fake.ts`. El proveedor de cada nivel es configuración de la operación; no se publica.
3. **Catálogo de voces en código** con identificadores propios y estables; el identificador del proveedor nunca sale del servidor. Retirar una voz devuelve `VOICE_UNAVAILABLE`.
4. **Tarifa publicada derivada**: la ruta `/app/status` compone el estado leyendo `apps`, `ai` y `pricing` por sus API públicas y pasando los precios de los modelos como parámetro a `pricing`. La tarifa es la del modelo más caro entre principal y respaldos, con el margen vigente y redondeo al alza, con versión estable. El importe cobrado no supera la tarifa aplicada al consumo real más el redondeo.
5. **Estado público versionado** con `schemaVersion` y solo campos opcionales nuevos (sin `extensions`).

## Alternativas consideradas

- Voz como `kind='chat'` con marca: descarta migración, pero rompe la validación de capacidades y el panel de operaciones.
- Un solo proveedor de voz: descartado por el propietario (LexVox ya usa dos).
- Tabla de voces con panel de administración: más superficie sin necesidad hoy; se revisa si el catálogo cambia a menudo.
- Que `apps` calcule la tarifa: imposible por el orden de dependencias (`apps` va antes que `pricing` y `ai`).
- Endpoint propio `GET /ai/pricing`: más superficie; LexVox ya lee `/app/status` (público, sin sesión).

## Consecuencias

- Una migración (fase 3) y una dependencia externa nueva por proveedor (verificar privacidad y precios antes de activarlos).
- `/app/status` crece: hay que mantener la prueba de compatibilidad de campos existentes.
- La tarifa publicada y el cobro comparten función de cálculo: un cambio de margen cambia ambos a la vez.
- Verificación pendiente, no resuelta por este ADR: no retención y no entrenamiento de los proveedores de voz, tiempos del proxy para respuestas de ≈ 11,5 MB.

## Hechos de la implementación (2026-12-20)

Anotados al implementar (el estado pasó a «Aceptado» el 2026-12-20):

- La voz es una columna propia `app_operations.speech_config` (proveedor y capacidades), no un campo de `capabilities`: así el `CHECK`
  `(kind = 'speech') = (speech_config IS NOT NULL)` lo garantiza la base. El proveedor no se publica; las capacidades y las voces sí.
- No hay conversión con ffmpeg: ambos proveedores entregan PCM s16le mono a 24 kHz; otro formato se trata como respuesta inválida.
- El coste de una síntesis se conoce de antemano (caracteres × tarifa): se reserva y se cobra el mismo importe.
- La concurrencia de una síntesis larga comparte ranura con la transcripción (`max_concurrent_transcriptions`).
- Pendiente de verificar con los proveedores reales: formato y duración del audio, no retención y no entrenamiento, y los tiempos y el
  tamaño de respuesta (≈ 11 a 17 MB) a través del proxy. Los modelos TTS de OpenAI `tts-1`, `tts-1-hd` y `gpt-4o-mini-tts` figuran
  como obsoletos con apagado previsto el 2027-01-06.
