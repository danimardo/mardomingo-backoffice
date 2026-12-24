# Corrección

- `src/lib/server/features/ai/service.ts` (`billAndClose`): `absorbedReason = 'debt_cap'` si `absorbed > 0`.
- Test de regresión nuevo: `src/lib/server/features/ai/debt-cap.int.test.ts`.

No se corrigen datos anteriores: las operaciones afectadas no llegaron a cobrarse ni guardaron el coste, y no hay de dónde
reconstruirlo. Se pueden localizar (solo lectura) como `status = 'provider_error' AND error_code = 'INTERNAL_ERROR'`, aunque ese
par también recoge otros fallos internos.
