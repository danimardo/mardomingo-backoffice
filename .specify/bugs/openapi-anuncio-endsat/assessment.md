# Evaluación: el OpenAPI no declara `announcements[].endsAt`

- **Slug**: openapi-anuncio-endsat
- **Created**: 2026-12-23
- **Source**: texto del propietario
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)
`GET /app/status` envía `endsAt` en cada anuncio y el OpenAPI no lo declara.

## Symptom
Un cliente generado desde el OpenAPI no conoce la fecha de fin; además el esquema publicado dice `additionalProperties: false`, así que la respuesta real no lo cumple.

## Reproduction
1. Publicar un anuncio y pedir `/app/status`.
2. Comparar con `AppStatus` en `docs/api/openapi-v1.json`.

## Suspected Code Paths
- `src/lib/server/api/openapi.ts` — `AppStatusSchema.announcements` sin `endsAt`.
- `specs/001-cuenta-mardomingo-v4/contracts/api-v1.md` (origen de `docs/api/api-v1.md`) — dice `endsAt: ISO`, sin `null`.

## Root Cause Hypothesis
El esquema del OpenAPI se escribe a mano aparte del tipo `AppStatusDto` y nada comprobaba que coincidieran. Confianza alta.

## Proposed Remediation
**Preferred**: añadir `endsAt: z.iso.datetime().nullable()`, aclarar `ISO\|null` en el contrato, regenerar con `pnpm docs:api` y añadir una prueba que exija que la respuesta del servicio pase el esquema sin perder ni ganar campos. La respuesta de la API no cambia.

**Files likely to change**: `openapi.ts`, contrato `api-v1.md`, `docs/api/`, `app-status-openapi.int.test.ts`.

**Tests to add or update**: la prueba de correspondencia, con anuncios con y sin fin, operaciones de voz y tarifas.

## Risks & Considerations
- `docs/api/api-v1.md` es copia del contrato de la spec 001: se corrige en el origen.

## Open Questions
Ninguna.
