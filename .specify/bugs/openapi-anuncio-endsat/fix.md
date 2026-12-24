# Arreglo: `announcements[].endsAt` en el OpenAPI

- **Slug**: openapi-anuncio-endsat
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary
El esquema declara `endsAt` (fecha ISO o null) y el contrato aclara que puede ser null. La respuesta de la API no cambia.

## Changes
| File | Change | Notes |
|------|--------|-------|
| `src/lib/server/api/openapi.ts` | modificado | campo nuevo |
| `specs/001-cuenta-mardomingo-v4/contracts/api-v1.md` | modificado | `ISO\|null` |
| `docs/api/openapi-v1.json`, `docs/api/api-v1.md` | regenerados | `pnpm docs:api` |
| `src/lib/server/api/app-status-openapi.int.test.ts` | añadido | respuesta real contra el esquema |

## Tests Added or Updated
- La prueba falló antes del arreglo solo por `endsAt`: no falta ningún otro campo de `AppStatus`.

## Deviations from Assessment
Ninguna.
