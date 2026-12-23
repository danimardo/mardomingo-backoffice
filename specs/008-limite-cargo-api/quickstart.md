# Quickstart: comprobar la 008

```bash
pnpm exec vitest run --project integration src/lib/server/features/ai
pnpm test:http
```

A mano, contra una instancia local con simuladores (`docs/operaciones/lexvox-configuracion.md`, sección 8):

1. `GET /api/v1/app/status` incluye `supportsMaxChargeMicro: true`.
2. `POST /ai/chat` con `maxChargeMicro: 1` responde `413 CHARGE_LIMIT_EXCEEDED` y el saldo no cambia.
3. La misma clave con un máximo amplio responde `200`; repetida, `409` con `details.chargedMicro`.
4. Cortando la conexión tras responder el proveedor, el reintento devuelve `chargedMicro: 0` y `originalChargedMicro`.
