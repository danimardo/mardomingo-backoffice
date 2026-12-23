# Verificación

- Antes de la corrección, `pnpm exec vitest run --project integration src/lib/server/features/ai/debt-cap.int.test.ts` falla con
  `SqliteError: CHECK constraint failed: ai_operations_absorbed_reason_matches_amount`.
- Después, pasa (1/1): cobra saldo más `max_debt` y registra el exceso como `debt_cap`.
- No verificado contra la producción desplegada.
