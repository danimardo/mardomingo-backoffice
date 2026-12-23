# Arreglo: periodo por defecto en estadísticas

- **Slug**: estadisticas-sin-periodo
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary
Sin `desde` ni `hasta`, la página usa los últimos 30 días de Madrid, hoy incluido.

## Changes
| File | Change | Notes |
|------|--------|-------|
| `src/routes/(web)/admin/estadisticas/+page.server.ts` | modificado | valor por defecto |
| `tests/http/admin-estadisticas.test.ts` | prueba | fechas e informe sin parámetros |

## Deviations from Assessment
Ninguna.
