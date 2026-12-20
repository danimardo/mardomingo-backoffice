# Contrato: cambios de `/api/v1` para LexVox (delta)

**Fecha**: 2026-12-19 · **Spec**: [../spec.md](../spec.md) · Se aplica a `docs/api/api-v1.md` y `docs/api/openapi-v1.json` como **primera tarea** de cada fase de código (constitución VI). Todo es aditivo, salvo lo marcado.

## 1. `POST /ai/chat` (fase 2)

Petición — campo nuevo opcional:

| Campo             | Tipo       | Regla                                                                                                                                                                                 |
| ----------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `maxOutputTokens` | entero ≥ 1 | ≤ `maxOutputTokens` de la operación; mayor → `400 VALIDATION_ERROR` (`details.field = "maxOutputTokens"`). Sin él, vale el de la operación. La reserva usa entrada real + este valor. |

Respuesta 200 — campo nuevo opcional:

```json
"usage": { "inputTokens": 2310, "outputTokens": 1480 }
```

Se omite si el proveedor no informa de los tokens de entrada. Nunca incluye el modelo.

## 2. Errores (fase 2)

| Código                                           | HTTP | Cambio                                                                                                                                                                                                                                |
| ------------------------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INSUFFICIENT_BALANCE`                           | 402  | `details` añade `totalMicro`, `reservedMicro`, `debtMicro` y `reason`: `"balance"` (no hay saldo), `"reserve"` (hay saldo reservado por otras peticiones), `"debt"` (deuda abierta). Se mantienen `requiredMicro` y `availableMicro`. |
| `PAYLOAD_TOO_LARGE`                              | 413  | `details` añade `maxChars` o `maxMb` (valor efectivo de la app).                                                                                                                                                                      |
| `CONTENT_REJECTED`                               | 422  | **Registrado, sin usar (D-02 cerrada el 2026-12-20).** Antes se planteó para la moderación del proveedor; se usa en su lugar: `PROVIDER_ERROR` (502) con `details.retryable: false`.                                                  |
| `REQUEST_IN_PROGRESS` (409)                      | 409  | Cabecera `Retry-After: 2` y `details.retryAfterSeconds`.                                                                                                                                                                              |
| `MAINTENANCE`, `SERVICE_LIMITED`, `APP_DISABLED` | 503  | Cabecera `Retry-After` (300 s; en mantenimiento con fin previsto, el menor entre lo que queda y 300 s) y `details.retryAfterSeconds`.                                                                                                 |

## 3. `GET /app/status` (fase 2)

Se mantienen todos los campos actuales con su forma. Campos nuevos, todos opcionales para el cliente:

```json
{
	"schemaVersion": 1,
	"limits": {
		"maxAudioSeconds": 600,
		"requestsPerMinute": 120,
		"maxConcurrent": null,
		"maxTextChars": 100000,
		"maxImageMb": 2
	},
	"operations": {
		"translate_balanced": {
			"timeoutMs": 180000,
			"kind": "chat",
			"supportsImageInput": false,
			"supportsMaxOutputTokens": true,
			"maxOutputTokens": 4000,
			"maxCostMicro": 52000
		}
	},
	"pricing": {
		"version": "a1b2c3d4",
		"operations": {
			"translate_balanced": {
				"kind": "chat",
				"inputPerMTokMicro": 450000,
				"outputPerMTokMicro": 1800000,
				"roundingMicro": 1
			}
		}
	}
}
```

- `maxConcurrent: null` significa «sin límite».
- `pricing.version` cambia solo cuando cambia algún precio publicado.
- El importe cobrado (`chargedMicro`) no supera `inputPerMTokMicro × tokens de entrada + outputPerMTokMicro × tokens de salida`, más el redondeo de 1 µc. Si no hay precio de un modelo asignado, la operación no aparece en `pricing` (no se inventa).
- Sigue siendo público (`X-App-Id`), sin sesión, sin bloqueo por mantenimiento.

## 4. `POST /ai/speech` (fase 3)

Petición (`strictObject`):

```json
{
	"operation": "speech_balanced",
	"language": "es",
	"turns": [
		{ "speaker": "A", "text": "Bienvenidos…" },
		{ "speaker": "B", "text": "Gracias…" }
	],
	"voices": { "A": "v01", "B": "v07" },
	"speed": 1.0
}
```

Cabecera `Idempotency-Key` opcional (UUID), ventana y comportamiento como el chat.

Respuesta 200:

```json
{
	"audio": "<base64>",
	"format": "pcm_s16le_24000_mono",
	"durationMs": 83250,
	"characters": 2314,
	"operationId": "op_…",
	"chargedMicro": 1520000,
	"balance": { "totalMicro": 0, "reservedMicro": 0, "availableMicro": 0, "debtMicro": 0 },
	"usage": { "characters": 2314 }
}
```

Errores: los de `/ai/chat` más `VOICE_UNAVAILABLE` (422: voz inexistente o retirada) y `PAYLOAD_TOO_LARGE` con `details.maxChars`, `details.maxTurns` o `details.maxSpeakers`. Audio vacío o silencioso → `502 PROVIDER_ERROR` sin cobro.

`GET /app/status` publica en `operations.<clave>.speech` las capacidades (`maxSpeakers`, `maxCharsPerRequest`, `maxTurnsPerRequest`, `supportsSpeed`, `sampleRate`, `languages`) y `voices: [{ id, name, description }]` sin el identificador del proveedor.

## 5. Compatibilidad

- Ningún campo existente cambia de nombre ni de tipo. Un test de contrato lo comprueba.
- Sin excepciones: D-02 se cerró el 2026-12-20 con `PROVIDER_ERROR` + `details.retryable: false`, aditivo para todos los clientes.
- OpenAPI: se regenera desde los esquemas Zod (`src/lib/server/api/openapi.ts`); los ejemplos de error de cada código nuevo se añaden a `docs/api/`.
