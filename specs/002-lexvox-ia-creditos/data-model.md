# Modelo de datos: LexVox como app cliente de IA con créditos

**Fecha**: 2026-12-19 · **Spec**: [spec.md](spec.md) · **Plan**: [plan.md](plan.md)

Casi todo es **configuración y estado calculado**. Las fases 1 y 2 no migran. La fase 3 migra una vez.

## Entidades

### App `lexvox` (existente: `apps`)

| Campo                                        | Valor                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------ |
| `slug`                                       | `lexvox` (regex `^[a-z][a-z0-9_-]*$`)                                          |
| `enforce_version`                            | desactivado al principio                                                       |
| `min_app_version`, `recommended_app_version` | editables                                                                      |
| `allowed_origins`                            | vacío (app de escritorio, sin `Origin`)                                        |
| Ajustes propios (sobrescriben el global)     | `ai_requests_per_minute` ≥ 120; `max_text_chars` ≥ 100 000; `max_image_mb` ≥ 2 |

### Operación (existente: `app_operations`)

15 operaciones de chat libre (`kind='chat'`, modo libre, sin plantilla), 5 tareas × 3 niveles:

| Tarea       | Claves                                                 | `temperature` (µ) | Imagen                       | Salida                      |
| ----------- | ------------------------------------------------------ | ----------------- | ---------------------------- | --------------------------- |
| Traducir    | `translate_eco`, `translate_balanced`, `translate_max` | 200               | no                           | ≈ 1–2 k tokens              |
| Glosario    | `glossary_*`                                           | 200               | no                           | corta                       |
| Visión      | `vision_*`                                             | 200               | **sí** (capacidad de imagen) | ≈ 400 tokens por imagen     |
| Guion       | `script_*`                                             | 700               | no                           | ≥ 4 000 tokens por petición |
| Maquetación | `layout_*`                                             | 200               | no                           | ≈ la entrada                |

Cada una: `model` y `fallbackModels` (los asigna el propietario, solo modelos sin retención ni entrenamiento), `maxOutputTokens`, `maxCostMicro`, `timeoutMs` (≥ 180 000), `capabilities`.

Fase 3: 3 operaciones `speech_eco|balanced|max` (`kind='speech'`, `timeoutMs` ≥ 120 000, capacidades abajo).

### Ajuste global (existente: `app_settings`)

- `welcome_credits`: **0** (fase 1). Valor actual por defecto: 1 000 000 000 µc.
- Fase 3, nuevos (globales, `MicroUsd`): `tts_gemini_price_per_1k_chars_usd`, `tts_openai_price_per_1k_chars_usd`.

### Capacidades de voz (fase 3; dentro de `app_operations.capabilities`)

```json
{
	"speech": {
		"maxSpeakers": 2,
		"maxCharsPerRequest": 2500,
		"maxTurnsPerRequest": 12,
		"supportsSpeed": false,
		"sampleRate": 24000,
		"languages": ["es", "en", "fr", "de", "it", "pt"]
	}
}
```

Reglas: `maxSpeakers ∈ {1,2}`; `maxTurnsPerRequest ≥ 1`; `maxCharsPerRequest ≥ 1`; `sampleRate = 24000`.

### Voz (fase 3; catálogo en código `ai/domain/voices.ts`)

| Campo                 | Regla                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------- |
| `id`                  | propio, estable e inmutable (`v01`…); nunca es el del proveedor                          |
| `name`, `description` | texto público                                                                            |
| `providerVoice`       | por proveedor; **no se publica**                                                         |
| `retired`             | si es `true`, `speech` devuelve `VOICE_UNAVAILABLE` y la voz sale del catálogo publicado |

### Tarifa publicada (calculada, no persistida)

Por operación de chat: `inputPerMTokMicro`, `outputPerMTokMicro`, `perImageMicro` (si procede), `roundingMicro` (el redondeo máximo de un cobro; no existe cargo mínimo). Por operación de voz: `perThousandCharsMicro`. Más `version` (hash corto de la tabla publicada). Derivada de: precio por token del modelo más caro entre principal y respaldos × margen (global → app → operación), con redondeo al alza.

### Operación en curso (existente: `ai_operations`)

Sin columnas nuevas. Para voz se reutilizan las existentes; las columnas de tokens guardan los caracteres (`input_chars`) si ya existen, o se documenta el uso de las actuales. **Pendiente de verificar** en la primera tarea de la fase 3 (`ai/schema.ts` tiene 139 líneas; si falta una columna se añade en la misma migración).

## Migración (fase 3)

| Migración          | Contenido                                 | Reversible    |
| ------------------ | ----------------------------------------- | ------------- |
| `00NN_speech_kind` | Amplía `app_operations_kind_enum` a `chat | transcription | image | speech`(SQLite: recrear la tabla con copia de filas, dentro de transacción) y las dos restricciones que dependen de`kind`(la de transcripción y la de modelo activo, ver`apps/schema.ts`) | Sí: filas `speech` primero se desactivan y se borran; ver `docs/operaciones/migraciones.md` |

Antes de aplicarla: backup (Litestream, ADR 0011) y consulta previa de filas con `kind` desconocido. Orden de despliegue: migración antes del código que escribe `speech`.

## Estados

El flujo de una operación de voz es el del chat (`in_progress → completed | provider_error | rejected | cancelled | undelivered`); no se añaden estados. `flagged` se reutiliza para el rechazo de contenido.

## Validaciones (frontera, Zod)

- `maxOutputTokens`: entero ≥ 1 y ≤ el de la operación.
- `turns`: 1..`maxTurnsPerRequest`; `speaker ∈ {A,B}`; texto no vacío; suma de caracteres ≤ `maxCharsPerRequest`.
- `voices`: una por hablante presente; todas del catálogo y no retiradas; nº de hablantes distintos ≤ `maxSpeakers`.
- `speed`: solo si `supportsSpeed`, rango `0.5..2.0`.
- `language`: BCP 47 corto y dentro de `languages`.
