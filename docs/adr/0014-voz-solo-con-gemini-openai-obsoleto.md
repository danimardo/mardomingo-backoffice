# 0014 — Voz solo con Gemini; el adaptador de OpenAI queda obsoleto

- **Estado:** Aceptado (2026-12-20). Enmienda al [ADR 0012](0012-voz-con-dos-proveedores-y-tarifa-publicada.md) en lo relativo a los dos proveedores; el resto del 0012 sigue vigente.

## Contexto

El ADR 0012 aceptó dos proveedores de voz tras `POST /api/v1/ai/speech`: Gemini (dos voces) y OpenAI (una voz, 4.000 caracteres). Al verificar los dos
con las claves reales el 2026-12-20 funcionaron. En la misma comprobación, la documentación oficial de OpenAI indica que `tts-1`, `tts-1-hd`,
`gpt-4o-mini-tts` y sus versiones fechadas están **obsoletos y se retiran el 2027-01-06**, y que el reemplazo es `gpt-realtime-2.1-mini` por la
API Realtime, que **no** es un modelo del endpoint `/audio/speech` (otro flujo de trabajo, no un cambio de nombre).

## Decisión

1. Las tres operaciones `speech_eco`, `speech_balanced` y `speech_max` usan **solo Gemini**: `gemini-3.8-flash-lite-tts` para el nivel económico y
   `gemini-3.8-flash-tts` para equilibrado y máximo (ambos probados con la clave real).
2. El adaptador de OpenAI **permanece en el código**, sin operación que lo use, marcado como obsoleto hasta su retirada; después se elimina.
3. No se escribe un adaptador de la API Realtime ahora. Si se quiere un segundo proveedor, se abre otra spec con su ADR.

## Consecuencias

- LexVox pierde la voz de una sola voz de 4.000 caracteres y el respaldo ante una caída de Gemini; sigue con dos voces y 2.500 caracteres por petición.
- Una sola tarifa que revisar (la de Gemini, que se duplica el 2027-01-01 en Flash-Lite).
- Un solo proveedor es un punto único de fallo: la voz depende de la disponibilidad y las condiciones de Gemini.

## Alternativas descartadas

- **Adaptador de la API Realtime de OpenAI:** trabajo grande y de formato distinto, sin verificar; se aplaza.
- **Dejar OpenAI activo hasta el 2027-01-06:** un cliente podría quedarse sin esa voz de golpe.
