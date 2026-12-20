# Quickstart: validar LexVox de extremo a extremo

**Fecha**: 2026-12-19 · Detalles en [contracts/api-v1-delta.md](contracts/api-v1-delta.md) y [data-model.md](data-model.md). Todo contra una **instancia local** con simuladores (`APP_ENV=test`); producción está cerrada (ADR 0011).

## Prerrequisitos

- `pnpm install`, `pnpm build`.
- Base de pruebas sembrada con la app `lexvox`, sus 15 operaciones de chat (y, en la fase 3, las 3 de voz) y cuentas con saldo 0, bajo y normal (tarea de semilla; `pnpm perf:seed` o la semilla de `apps/seed.ts` ampliada).
- Servidor: `node build/index.js` con los adaptadores falsos.

## Fase 1 — configuración

> Atajo para pruebas locales: `pnpm lexvox:seed --db <ruta> --migrate --activate --with-users` crea la app y las 18 operaciones (ver
> `docs/operaciones/lexvox-configuracion.md`, sección 8). No sustituye al alta real en el panel.

1. Entrar como administrador y seguir `docs/operaciones/lexvox-configuracion.md` (crear la app, las 15 operaciones, los límites y `welcome_credits = 0`).
2. `GET /api/v1/app/status` con `X-App-Id: lexvox` devuelve 200 con las 15 operaciones y `timeoutMs`.
3. Registrar una cuenta nueva y verificarla: el saldo es 0 y no hay bolsa de bienvenida (`GET /me`).
4. Iniciar sesión con la misma cuenta desde `lexvox` y desde `secretario`: mismo saldo.

## Fase 2 — texto y visión

1. Con una cuenta con saldo: `POST /ai/chat` con `translate_balanced` → 200, `chargedMicro > 0`, `usage` presente.
2. `maxOutputTokens` por encima del de la operación → 400 con `field: maxOutputTokens`.
3. Cuenta con 5 créditos y 16 peticiones simultáneas de `translate_eco` con `maxOutputTokens: 2500` → ningún `INSUFFICIENT_BALANCE` mientras el cobro acumulado quepa.
4. Saldo 0 → 402 con `reason: "balance"`; con saldo reservado por otras → `reason: "reserve"`; con deuda → `reason: "debt"`.
5. Simulador del proveedor que modera → error de rechazo de contenido (según D-02), sin cobro.
6. Texto mayor que `max_text_chars` → 413 con `details.maxChars`.
7. `GET /app/status` incluye `schemaVersion`, `limits`, `operations` y `pricing`; todos los campos anteriores siguen igual.
8. `pnpm test` (incluye propiedad «cobro ≤ tarifa publicada»), `pnpm test:http`, `pnpm test:trace`, `pnpm check`, `pnpm lint:changed`.

## Fase 3 — voz (solo planificada)

1. `POST /ai/speech` con `speech_balanced`, dos turnos y dos voces → audio PCM 24 kHz con duración entre `caracteres/40` y `caracteres/3 + 3` s.
2. Audio vacío o silencioso del simulador → `502 PROVIDER_ERROR`, saldo intacto.
3. Voz retirada → `VOICE_UNAVAILABLE`.
4. Mismo `Idempotency-Key` tras corte → sin doble cobro.

## Verificaciones externas (no automatizables hoy)

Registros del proxy y de OpenObserve, copias de Litestream, y condiciones de pago de Gemini y OpenAI: ver `docs/operaciones/privacidad-ia.md`. Resultado «no verificado» hasta que se hagan.
