# Evaluación: `/admin/estadisticas` abre sin periodo

- **Slug**: estadisticas-sin-periodo
- **Created**: 2026-12-23
- **Source**: texto del propietario
- **Verdict**: valid
- **Severity**: low

## Report (verbatim or summarized)
La página abre con «Indica un periodo válido»; debe abrir con un periodo ya seleccionado (últimos 30 días, Madrid).

## Symptom
Sin parámetros no hay fechas ni informe.

## Reproduction
1. Abrir `/admin/estadisticas` como administrador.

## Suspected Code Paths
- `src/routes/(web)/admin/estadisticas/+page.server.ts` — `desde`/`hasta` por defecto son cadenas vacías.

## Root Cause Hypothesis
No hay valor por defecto del periodo. Confianza alta.

## Proposed Remediation
**Preferred**: si faltan los dos, usar `hasta` = hoy en Madrid y `desde` = hoy − 29 días. Un periodo parcial o inválido sigue mostrando el aviso.

**Files likely to change**: `+page.server.ts`, `tests/http/admin-estadisticas.test.ts`.

**Tests to add or update**: HTTP: sin parámetros muestra fechas e informe; periodo inválido mantiene el aviso.

## Risks & Considerations
- La página calcula el informe en cada entrada.

## Open Questions
Selectores de fecha y gráficas quedan fuera.
