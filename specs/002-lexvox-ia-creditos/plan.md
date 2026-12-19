# Implementation Plan: LexVox como app cliente de IA con créditos

**Branch**: `002-lexvox-ia-creditos` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-lexvox-ia-creditos/spec.md`

## Summary

LexVox (app de escritorio) usa el backend como proxy de IA con créditos. El plan separa tres fases:

1. **Fase 1 — configuración, sin código** (LV-FR-01..04): app `lexvox`, 15 operaciones de chat libre, límites y tiempos por app y saldo de bienvenida a 0, hechos desde el panel de administración, con un procedimiento escrito y comprobado contra el build. Incluye revisar los textos que prometen el regalo, también los borradores legales (decisión del propietario).
2. **Fase 2 — código de texto y visión** (LV-FR-05..13): `maxOutputTokens` por petición, detalle de `INSUFFICIENT_BALANCE`, `CONTENT_REJECTED`, `413` con detalle, `usage`, `Retry-After`, y un `/app/status` ampliado (límites, capacidades, coste máximo, precios derivados y `schemaVersion`). Contrato primero (`docs/api/`).
3. **Fase 3 — voz, solo planificada** (LV-FR-14..18): `POST /ai/speech`, operaciones `speech_*`, dos adaptadores de proveedor con simuladores, catálogo de voces propio, validación de audio y entorno de pruebas. No se implementa hasta que el propietario lo autorice.

Todo es **aditivo** sobre `/api/v1`, con una excepción que decide el propietario: el código devuelto cuando el proveedor modera el contenido (ver «Decisiones pendientes» en `research.md`, D-02).

## Technical Context

**Language/Version**: TypeScript 5.x estricto sobre Node 24.21.0 (versiones fijadas por la constitución; sin cambios).

**Primary Dependencies**: SvelteKit 2 + Svelte 5, Drizzle + `better-sqlite3`, Zod (+ `zod-openapi`), Better Auth. **Sin dependencias nuevas** en las fases 1 y 2. En la fase 3, los adaptadores de voz se escriben sobre `fetch` (como `openrouter` y `mistral`) y reutilizan `ffmpeg`/`ffprobe`; si el proveedor exige un SDK, se justifica en el plan antes de añadirlo.

**Storage**: SQLite (Drizzle). Fases 1 y 2: **sin migración** (todo cabe en `app_settings`, `app_operations.capabilities` y el estado calculado). Fase 3: **una migración** que amplía el `CHECK` de `app_operations.kind` con `speech` (SQLite exige recrear la tabla; ver `data-model.md` y `docs/operaciones/migraciones.md`).

**Testing**: Vitest (unit, componente, integración con SQLite real y adaptadores falsos), `test:http` contra el build, Playwright solo para la web (esta funcionalidad es de API; la UI de administración de operaciones ya existe). `pnpm test:trace` para `CA` → test.

**Target Platform**: contenedor Docker en Coolify, una instancia (ADR 0002), `https://backend.mardomingo.com` (ADR 0010), producción cerrada hasta el lanzamiento (ADR 0011).

**Project Type**: servicio web (monolito modular SvelteKit): API `/api/v1` y web de administración.

**Performance Goals**: hasta 32 peticiones de IA en vuelo por persona (2 trabajos × 16); peticiones de chat de hasta 180 s y de voz de hasta 120 s; respuestas de voz de ≈ 11,5 MB en base64. `GET /app/status` anónimo se llama al abrir la app y como máximo cada 6 horas por instalación.

**Constraints**: constitución I (dinero en enteros, reserva, «si falla no se cobra»), II/XI (ni contenido ni registro de contenido), VI (contrato primero), XII (validación en la frontera). El cobro real no puede superar la reserva en las operaciones de `lexvox` (LV-FR-13).

**Scale/Scope**: 1 app nueva, 18 operaciones (15 de chat + 3 de voz), 2 proveedores de voz, ≈ 10 campos o códigos nuevos en el contrato.

## Constitution Check

_GATE: pasa antes de la Fase 0 y se revalida tras el diseño (Fase 1)._

| Principio                          | Evaluación                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Integridad del dinero           | **Cumple.** La reserva sigue siendo entrada real + tope de salida; solo `credits` escribe en el saldo; los precios publicados se derivan con la misma función de cobro que usa la reserva (`pricing`), de modo que no hay dos cálculos. Se añade una prueba de propiedad: el cobro nunca supera la tarifa publicada aplicada al consumo real más el redondeo. |
| II. Privacidad por diseño          | **Cumple, con verificación externa pendiente.** No se guarda contenido; el audio y el texto de voz pasan por el mismo camino que el chat. La no retención de Gemini/OpenAI de pago, del proxy y de los registros **no está verificada**: es una tarea de verificación documentada (T-PRIV) que bloquea el lanzamiento, no el desarrollo.                      |
| III. Seguridad                     | **Cumple.** `/ai/speech` exige Bearer, validación estricta (Zod `strictObject`), límites de tamaño y de frecuencia como el resto. `/app/status` es público por diseño y solo amplía datos de configuración de la app solicitada.                                                                                                                              |
| IV. Monolito modular               | **Cumple** (ver Architecture Check).                                                                                                                                                                                                                                                                                                                          |
| V. Test-first                      | **Cumple.** Cada tarea de código lleva su prueba escrita antes; `CA` del spec → test en `Historias.md` 15.                                                                                                                                                                                                                                                    |
| VI. Contrato primero               | **Cumple.** La primera tarea de la fase 2 y de la fase 3 actualiza `docs/api/api-v1.md` y `openapi-v1.json`; el contrato se verifica con el test de contrato existente.                                                                                                                                                                                       |
| VII. Multi-app                     | **Cumple.** Todo se parametriza por app; la bienvenida a 0 es un ajuste global ya existente.                                                                                                                                                                                                                                                                  |
| VIII. Configurable sin redesplegar | **Cumple.** Operaciones, límites, tiempos, bienvenida y márgenes son ajustes del panel. Lo único que va en código es el catálogo de voces (fase 3), justificado en `research.md` D-08.                                                                                                                                                                        |
| IX. Accesibilidad / XIII. Diseño   | **No aplica** al código nuevo (API). La revisión de textos de la fase 1 toca páginas existentes: sin componentes nuevos.                                                                                                                                                                                                                                      |
| X. Simplicidad operativa           | **Cumple.** Sin servicios nuevos; los proveedores de voz son adaptadores.                                                                                                                                                                                                                                                                                     |
| XI. Registro sin contenido         | **Cumple.** Nuevos eventos de log solo con operación, instante, importes y conteos.                                                                                                                                                                                                                                                                           |
| XII. Validación en las fronteras   | **Cumple.** `maxOutputTokens`, `turns`, `voices` y `speed` se validan con Zod; las capacidades de la operación, en `domain/`.                                                                                                                                                                                                                                 |

Resultado: sin violaciones. **Riesgo registrado** (no violación): el cambio de código para el rechazo por moderación afecta a clientes actuales (ver D-02).

## Architecture Check

Evaluado contra `ARCHITECTURE.md` §12.

- [x] **Cumple la constitución** (tabla anterior).
- [x] **Ubicación de ficheros (§7).** Cada fichero nuevo va en su funcionalidad: `ai/domain/` (puro: tope de salida, validación de audio, capacidades de voz, tarifa), `ai/service.ts` y `ai/speech.ts` (orquestación), `ai/contract.ts` (Zod), `ai/events.ts`; `pricing/domain/tariff.ts` (tarifa derivada); `apps/config.ts` y `apps/service.ts` (límites y capacidades); `adapters/<proveedor>/` con `fake.ts` (voz).
- [x] **Aristas nuevas** (solo `index.ts` de funcionalidades anteriores):

  | Desde              | Hacia                                | Para qué                                                                                         | ¿Permitida?                                                                                                       |
  | ------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
  | `ai` (12)          | `credits` (6)                        | detalle del saldo al rechazar (`reserve` ya existe; se amplía el resultado)                      | Sí, ya existía                                                                                                    |
  | `ai` (12)          | `pricing` (5)                        | `chargeFor` ya usado; nueva función de tarifa pública                                            | Sí                                                                                                                |
  | ruta `/app/status` | `apps` (3), `ai` (12), `pricing` (5) | compone el estado: operaciones y límites (`apps`), precios de modelos (`ai`), tarifa (`pricing`) | Sí: las rutas componen y pasan los datos **por parámetro**; `apps` no importa `pricing` ni `ai` (son posteriores) |
  | `ai`               | `adapters/<tts>`                     | proveedores de voz por su interfaz                                                               | Sí                                                                                                                |

  Ningún agregado de una funcionalidad posterior se importa: el precio por token del modelo lo lee `ai` y la ruta lo entrega a `pricing` como parámetro.

- [x] **Tablas.** Sin tablas nuevas. Fase 3: cambio de `CHECK` en `app_operations` (dueña: `apps`); la fila de `speech` usa `capabilities` (JSON existente), de modo que `ai` solo la lee por la API de `apps`.
- [x] **Transacciones** las abre el servicio que orquesta, sin `await` dentro (se mantiene el patrón del chat: transacción 1 reserva, proveedor fuera, transacción 2 liquida).
- [x] **Reutiliza lo existente**: la tubería de `/ai/chat` (idempotencia, frecuencia, reserva, fallback, liquidación) se generaliza para voz en lugar de duplicarse; `ffmpeg`/`ffprobe` para conversión y duración; `numberSetting` para los ajustes.
- [x] **Abstracciones nuevas justificadas**: (a) puerto `SpeechSynthesizer` con dos implementaciones reales porque hay dos proveedores con capacidades distintas; (b) `domain/tariff.ts` porque hay que publicar una tarifa y el cobro y la publicación deben usar el mismo cálculo.
- [x] **Eventos** nuevos en `ai/events.ts`: `ai.operation.content_rejected`, `ai.speech.started/completed/failed` (sin contenido).
- [x] **Estrategia de tests**: `Historias.md` 15; pruebas de dominio, de integración con SQLite y adaptadores falsos, `test:http`, test de arquitectura y de contrato.
- [x] **Interfaz**: no se crean componentes. Se revisan textos (`messages/es.json`) y borradores legales; sin cambios de diseño.
- [x] **Seguridad**: autorización por Bearer y por app en cada endpoint; sin datos internos en las respuestas (ni modelo ni proveedor; el catálogo de voces usa identificadores propios).
- [x] **Impacto en otras funcionalidades y en el OpenAPI**: `apps`, `credits`, `ai`, `pricing` y la ruta de estado; OpenAPI: `/ai/chat` (campos nuevos), `/ai/speech` (nuevo), `/app/status`, códigos `CONTENT_REJECTED` y `VOICE_UNAVAILABLE`, `details` nuevos. Afecta a `secretario` solo por el cambio D-02 y por la bienvenida a 0.
- [x] **Reglas rotas**: ninguna. Se propone el ADR 0012 (estado «Propuesto») por la dependencia externa nueva (voz) y la ampliación del `CHECK`.

## Project Structure

### Documentation (this feature)

```text
specs/002-lexvox-ia-creditos/
├── plan.md              # Este fichero
├── research.md          # Fase 0: decisiones y alternativas
├── data-model.md        # Fase 1: ajustes, capacidades y estado publicado
├── quickstart.md        # Fase 1: cómo validarlo de extremo a extremo
├── contracts/
│   └── api-v1-delta.md  # Fase 1: cambios del contrato /api/v1 (se aplican a docs/api/ en la fase 2)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/lib/server/features/
├── ai/
│   ├── contract.ts            # + maxOutputTokens, usage, SpeechRequestBody/ResponseBody (fase 3)
│   ├── service.ts             # reserva con tope por petición, detalle de saldo, CONTENT_REJECTED, usage
│   ├── speech.ts              # fase 3: orquestación de /ai/speech
│   ├── domain/
│   │   ├── output-cap.ts      # tope de salida efectivo (puro)
│   │   ├── speech-input.ts    # fase 3: capacidades, turnos, voces (puro)
│   │   ├── voices.ts          # fase 3: catálogo propio y estable
│   │   └── audio-check.ts     # fase 3: no vacío, no silencio (puro)
│   └── events.ts
├── credits/                    # el resultado de reserve() trae reservado, total y deuda
├── apps/                       # límites y capacidades por operación; semilla de la app de pruebas
└── pricing/
    └── domain/tariff.ts        # tarifa derivada, redondeada al alza

src/lib/server/adapters/
├── gemini-tts/   (fase 3)      # puerto SpeechSynthesizer + fake.ts
└── openai-tts/   (fase 3)      # idem

src/routes/api/v1/
├── ai/speech/+server.ts        # fase 3
└── app/status/+server.ts       # compone apps + ai + pricing

docs/api/                       # api-v1.md y openapi-v1.json (contrato primero)
docs/operaciones/lexvox-configuracion.md   # fase 1: procedimiento de configuración
docs/operaciones/privacidad-ia.md          # verificación de proveedores y registros
docs/adr/0012-voz-con-dos-proveedores-y-tarifa-publicada.md   # Propuesto
```

**Structure Decision**: se amplía el monolito modular existente; sin carpetas nuevas de primer nivel. La voz se añade a `ai` (comparte tubería con el chat) y no como funcionalidad nueva, porque reutiliza idempotencia, reserva, liquidación y límites sin necesitar tablas propias.

## Complexity Tracking

| Elemento                      | Por qué hace falta                                                                  | Alternativa más simple descartada                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Migración de `CHECK` (fase 3) | `kind='speech'` no cabe en el enum actual y SQLite no altera un `CHECK` en sitio    | Guardar voz como `kind='chat'` con una marca: rompería la validación de capacidades y el panel de operaciones |
| Dos adaptadores de voz        | Decisión del propietario (como LexVox hoy): capacidades distintas (2 voces / 1 voz) | Un solo proveedor: descartado por el propietario                                                              |
| Catálogo de voces en código   | Identificadores propios y estables, retirada → `VOICE_UNAVAILABLE`                  | Tabla de voces con panel: más superficie sin necesidad hoy (D-08)                                             |
