# Contrato: formato del fichero de aplicación (versión 1)

Fuente de verdad del esquema Zod (`AppFile`), del JSON Schema generado y de la guía para el agente de IA. Si una regla cambia, cambia aquí primero.

## Reglas generales

- Un único objeto JSON, UTF-8, `strictObject`: **cualquier clave desconocida se rechaza** (IM-FR-06).
- Claves en `snake_case`, como las columnas JSON existentes. Excepción heredada: dentro de `speech_config` las claves siguen en `camelCase` (`maxSpeakers`, `maxTurnsPerRequest`, …), como hoy.
- Importes: enteros no negativos en las unidades del sistema (`max_cost_micro` en µc, `margin_ppm` en ppm, `estimated_max_cost_micro_usd` en µUSD). Nunca decimales. **1 crédito = 1 000 000 µc** (0,5 créditos = 500 000).
- Tamaño máximo: ajuste `app_import_max_kb`; operaciones máximas: `app_import_max_operations`.
- `format_version` obligatorio; la versión 1 es la única admitida hoy. Cualquier otra se rechaza indicando las admitidas.
- Opcional `"$schema"` (cadena) para que los editores validen; se ignora al importar.

## Estructura

```jsonc
{
	"$schema": "…/esquema", // opcional
	"format_version": 1, // obligatorio

	"app": {
		"slug": "secretario", // obligatorio; ^[a-z][a-z0-9-]*$
		"name": "Secretario AI", // obligatorio
		"description": "…", // opcional, por defecto ""
		"client_types": ["desktop"], // obligatorio; desktop | web | mobile, sin repetidos
		"allowed_origins": [], // opcional; https://host[:puerto], sin ruta
		"links": {
			// obligatorio
			"landing": { "type": "internal" }, // o { "type": "external", "url": "https://…" }
			"download_url": null, // opcional
			"release_notes_url": null // opcional
		},
		"min_app_version": "4.0.0", // opcional (semver)
		"recommended_app_version": null, // opcional
		"enforce_version": false, // opcional; true exige min_app_version
		"support_email": null // opcional
	},

	"sync_schema": {
		// obligatorio
		"categories": {
			"quickTexts": { "strategy": "items", "key": "id", "tombstone_ttl_days": 90 },
			"preferences": { "strategy": "keyed", "keys": ["theme", "language"] },
			"notes": { "strategy": "block", "personal": true }
		}
	},

	"operations": [
		// 0 a app_import_max_operations
		{
			"key": "describe_prompt", // obligatorio; ^[a-z][a-z0-9_-]*$, máx. 64 (como en la API); único en el fichero
			"name": "Descripción de un prompt",
			"kind": "chat", // chat | transcription | image | speech
			"mode": "libre", // v1: solo "libre" (ver «Modo plantilla»)
			"temperature_milli": 300, // 0–2000; por defecto 700
			"max_output_tokens": 80, // obligatorio y > 0 si kind = chat
			"reasoning_effort": null, // opcional: none | minimal | low | medium | high | xhigh | max; solo en chat e image (BE-FR-77)
			"timeout_ms": 30000, // obligatorio, > 0
			"capabilities": { "image_input": false, "structured_output": false, "tools": false },
			"limits": { "max_text_chars": 4000 }, // opcional: max_text_chars, max_image_mb
			"group_label": "Voz y texto", // opcional
			"transcription_config": null, // obligatorio si kind = transcription; prohibido si no
			"speech_config": null, // obligatorio si kind = speech; prohibido si no

			"proposal": {
				// opcional: SOLO propuestas, las decide el administrador
				"model": "<id-del-catalogo>",
				"fallback_models": [],
				"max_cost_micro": 500000, // tope de coste por operación (0,5 créditos)
				"margin_ppm": null, // opcional, ≥ 1.000.000
				"estimated_max_cost_micro_usd": null
			}
		}
	]
}
```

## Qué decide el fichero y qué decide el administrador

- **El fichero decide**: identidad, forma de las operaciones (tipo, límites, capacidades, tiempos) y esquema de sincronización.
- **Los modelos de `transcription_config`** (`primary.model` y `backup.model`) también son propuestas: la vista previa los muestra editables y se validan contra los modelos conocidos igual que `proposal.model`. El `provider` de `speech_config` es un valor cerrado (`gemini` | `openai`) que se muestra en la vista previa.
- **El administrador decide, al confirmar**: `model`, `fallback_models`, `max_cost_micro`, `margin_ppm`, `estimated_max_cost_micro_usd` de cada operación nueva y si queda **activa**. `proposal` solo precarga la vista previa.
- Una operación **sin** `proposal.max_cost_micro` no puede confirmarse hasta que el administrador fije un tope (la columna lo exige > 0).
- Una operación **activa** exige modelo (o ser `transcription` con su configuración).

## Validaciones (autoridad: el importador; el JSON Schema las refleja salvo las referenciales)

| Regla                                                                                                 | Origen                                                                                     |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `slug`, tipos de cliente, orígenes, enlaces, esquema de sincronización                                | `isValidSlug`, `ClientTypes`, `AllowedOrigins`, `AppLinks`, `SyncSchema`                   |
| `capabilities`, `limits`, `transcription_config`, `speech_config`, `fallback_models`                  | `Capabilities`, `OperationLimits`, `TranscriptionConfig`, `SpeechConfig`, `FallbackModels` |
| Reglas de coherencia de la operación                                                                  | `operationRuleIssues` (la misma que el alta manual)                                        |
| Clave de operación única en el fichero                                                                | importador                                                                                 |
| En `speech`, modelo y respaldos con forma de modelo de voz de Gemini; se quita `google/` (2027-01-01) | `operation-model.ts`; no están en el catálogo de OpenRouter                                |
| En los demás tipos, modelo y respaldos ∈ catálogo de modelos conocidos                                | referencial; lo calcula la ruta y llega por parámetro                                      |
| `max_cost_micro` ≤ `app_import_max_operation_cost_micro`; `margin_ppm` ≤ `app_import_max_margin_ppm`  | ajustes                                                                                    |
| `enforce_version = true` ⇒ `min_app_version` presente                                                 | restricción de la tabla `apps`                                                             |

## Modo plantilla (limitación de la v1)

Las operaciones de modo `plantilla` necesitan una versión de plantilla (mensajes, variables, formato de respuesta, herramientas) que **no forma parte de este formato**. En la versión 1 el fichero solo admite `"mode": "libre"`; `"plantilla"` se rechaza con un mensaje claro. Ampliarlo exige una versión 2 del formato.

## Salida de la exportación

La exportación produce este mismo formato: `proposal` con el modelo, los respaldos, el tope y el margen vigentes de cada operación (activas e inactivas); `reasoning_effort` solo en las operaciones que lo tienen definido; sin `id`, fechas, estado de mantenimiento, ajustes, anuncios ni sobrescrituras; `support_email` solo el de la app. Claves en orden estable.

## Versionado

Cambios compatibles (campo opcional nuevo): misma versión. Cambios incompatibles: `format_version` 2, con la 1 admitida mientras haya apps que la usen. La guía y el esquema declaran la versión.
