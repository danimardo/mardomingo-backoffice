# Guía del fichero de aplicación (formato versión 1)

Esta guía está pensada para que **un agente de IA (o una persona) genere el fichero JSON** con el que el administrador da de alta una app en el back office de Cuenta Mardomingo, o le añade operaciones. El JSON Schema (`app-file.schema.json`, descargable desde la pantalla de importación) valida la forma; esta guía explica el significado y lo que el esquema no puede comprobar.

## Cómo funciona

1. Tú generas el fichero. **Solo propones**: modelo, modelos de respaldo, tope de coste y margen son sugerencias.
2. El administrador sube el fichero en `/admin/apps/importar` y ve una **vista previa**. Ahí revisa y edita el dinero, elige qué operaciones quedan **activas** y escribe un motivo.
3. Al confirmar se crea la app (si no existe) y se **añaden las operaciones que falten**. Importar de nuevo una app que ya existe **nunca modifica ni sustituye** lo que ya hay: solo añade operaciones con una clave nueva.

Nada que cueste dinero se fija sin la decisión del administrador. Si algo no es válido, el fichero se rechaza entero y no se guarda nada.

## Reglas generales

- Un único objeto JSON en UTF-8. **Cualquier clave desconocida se rechaza**: no inventes campos.
- Claves en `snake_case`. Única excepción: dentro de `speech_config` van en `camelCase` (`maxSpeakers`, `maxTurnsPerRequest`, …).
- Los importes son **enteros no negativos**, nunca decimales: `max_cost_micro` en micro-créditos (**1 crédito = 1 000 000**, así que 0,5 créditos = `500000`), `margin_ppm` en partes por millón y `estimated_max_cost_micro_usd` en micro-dólares.
- `format_version` es obligatorio y hoy solo vale `1`.
- Puedes poner `"$schema"` (cadena) para que tu editor valide; se ignora al importar.
- Tamaño máximo y número máximo de operaciones: los fija el administrador (por defecto 256 KB y 50 operaciones).

## Estructura

```jsonc
{
	"format_version": 1,
	"app": {
		"slug": "mi-app", // ^[a-z][a-z0-9-]*$ ; no uses "importar"
		"name": "Mi app",
		"description": "", // opcional
		"client_types": ["desktop"], // desktop | web | mobile, sin repetidos
		"allowed_origins": [], // opcional; https://host[:puerto], sin ruta
		"links": {
			"landing": { "type": "internal" }, // o { "type": "external", "url": "https://…" }
			"download_url": null, // opcional
			"release_notes_url": null // opcional
		},
		"min_app_version": "1.0.0", // opcional, semver
		"recommended_app_version": null, // opcional
		"enforce_version": false, // true exige min_app_version
		"support_email": null // opcional
	},
	"sync_schema": {
		"categories": {
			"quickTexts": { "strategy": "items", "key": "id", "tombstone_ttl_days": 90 },
			"preferences": { "strategy": "keyed", "keys": ["theme", "language"] },
			"notes": { "strategy": "block" }
		}
	},
	"operations": [
		{
			"key": "describe_prompt", // ^[a-z][a-z0-9_-]*$, máx. 64, única en el fichero
			"name": "Descripción de un prompt",
			"kind": "chat", // chat | transcription | image | speech
			"mode": "libre", // en la v1 solo "libre"
			"temperature_milli": 300, // 0–2000; por defecto 700
			"max_output_tokens": 80, // obligatorio y > 0 si kind = chat
			"reasoning_effort": null, // opcional: none | minimal | low | medium | high | xhigh | max; solo en chat e image
			"timeout_ms": 30000, // obligatorio, > 0
			"capabilities": { "image_input": false, "structured_output": false, "tools": false },
			"limits": { "max_text_chars": 4000 }, // opcional: max_text_chars, max_image_mb
			"group_label": null, // opcional
			"transcription_config": null, // obligatorio si kind = transcription; prohibido si no
			"speech_config": null, // obligatorio si kind = speech; prohibido si no
			"proposal": {
				"model": "anthropic/claude-haiku-5.5",
				"fallback_models": ["openai/gpt-5.6-luna"],
				"max_cost_micro": 500000,
				"margin_ppm": null, // opcional, ≥ 1 000 000
				"estimated_max_cost_micro_usd": null
			}
		}
	]
}
```

## Transcripción y voz

Una operación `transcription` lleva `transcription_config` (y ninguna `speech_config`); una `speech`, lo contrario.

```jsonc
"transcription_config": {
	"primary": { "enabled": true, "model": "mistral/voxtral-mini-latest", "timeout_ms": 60000, "retry_delays_ms": [1000, 3000] },
	"backup": { "model": "openai/gpt-5.6-luna", "timeout_ms": 60000 } // opcional
}
```

- `primary` es el proveedor principal y `backup`, el de respaldo. `enabled` activa o desactiva el principal; `retry_delays_ms` son las esperas entre reintentos, en milisegundos.
- Los modelos de `primary` y `backup` son propuestas: el administrador los confirma en la vista previa.

```jsonc
"speech_config": {
	"provider": "gemini",
	"maxSpeakers": 2,
	"maxTurnsPerRequest": 20,
	"maxCharsPerRequest": 4000,
	"supportsSpeed": true,
	"sampleRate": 24000,
	"languages": ["es", "en"]
}
```

- En `speech_config` las claves van en `camelCase`.
- En `proposal.model` va el nombre del modelo de voz de Google, sin prefijo: `gemini-3.8-flash-lite-tts` o `gemini-3.8-flash-tts`. Si escribes `google/` delante, se quita. No se comprueba que Google lo ofrezca.
- `maxSpeakers`, `maxTurnsPerRequest` y `maxCharsPerRequest` acotan cada petición; `supportsSpeed` indica si admite velocidad; `sampleRate` es la frecuencia de muestreo y `languages`, los idiomas admitidos.

## Esquema de sincronización

Cada categoría de `sync_schema.categories` elige una estrategia:

- `items`: lista de elementos con identificador (`key`) y caducidad de las bajas (`tombstone_ttl_days`).
- `keyed`: conjunto de claves fijas (`keys`).
- `block`: un único bloque de datos. Con `"personal": true` se marca como dato personal.

## Qué decide quién

- **El fichero decide**: identidad de la app, forma de cada operación (tipo, límites, capacidades, tiempos) y esquema de sincronización.
- **El administrador decide**: modelo, respaldos, tope de coste, margen y si la operación queda activa. Lo que pongas en `proposal` solo precarga la vista previa. Los modelos de `transcription_config` también son propuestas.
- Una operación **sin** `proposal.max_cost_micro` no se puede confirmar hasta que el administrador fije un tope.
- Una operación **activa** necesita modelo (o ser `transcription` con su configuración).

## Qué se rechaza (y cómo evitarlo)

| Error                                                   | Causa                                                                             |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Campo desconocido                                       | Has escrito una clave que el formato no tiene. Quítala.                           |
| Versión de formato no admitida                          | `format_version` distinto de `1`.                                                 |
| Modo no admitido                                        | `mode` distinto de `libre` (las plantillas no forman parte de la v1).             |
| Clave de operación repetida                             | Dos operaciones con la misma `key`.                                               |
| `max_output_tokens` ausente en `chat`                   | Toda operación `chat` lo necesita, mayor que 0.                                   |
| Configuración que no corresponde al tipo                | `transcription_config` solo en `transcription`, `speech_config` solo en `speech`. |
| Respaldo igual al modelo principal                      | `fallback_models` no puede repetir `model`.                                       |
| `enforce_version` sin `min_app_version`                 | Si exiges versión, indica la mínima.                                              |
| Modelo desconocido, tope o margen por encima del máximo | Los corrige el administrador en la vista previa; propón valores prudentes.        |
| Modelo que no es de voz en una `speech`                 | Debe empezar por `gemini-` y contener `tts`.                                      |
| Demasiado grande o demasiadas operaciones               | Divide el fichero.                                                                |

## Modo plantilla

Las operaciones de modo `plantilla` necesitan una plantilla (mensajes, variables, formato de respuesta, herramientas) que **no forma parte de este formato**. En la versión 1 usa siempre `"mode": "libre"`.

## Ejemplos

Estos ficheros están en `docs/apps/ejemplos/`:

- `minima.app.json`: una app con una sola operación `chat`.
- `voz-y-transcripcion.app.json`: una operación `transcription` con modelo de respaldo y una `speech`, más orígenes, enlaces externos y sincronización.
- `secretario.app.json`: la app real Secretario AI con sus 13 operaciones. Para una app que ya existe, las operaciones repetidas se ignoran y solo se añaden las nuevas (por ejemplo, `describe_prompt` y `describe_snippet`).

Una app ya creada se puede **exportar** desde su ficha en el back office; el fichero resultante tiene este mismo formato y se puede volver a importar.

## Lista de comprobación antes de entregar el fichero

- [ ] `format_version` es `1` y no hay claves fuera de las de esta guía.
- [ ] Todos los importes son enteros; el tope está en micro-créditos (1 crédito = 1 000 000).
- [ ] Cada operación `chat` tiene `max_output_tokens`; cada `transcription` y `speech` tiene su configuración.
- [ ] Las claves de operación son únicas y cumplen `^[a-z][a-z0-9_-]*$`.
- [ ] `mode` es `libre` en todas.
- [ ] El fichero pasa el JSON Schema.
