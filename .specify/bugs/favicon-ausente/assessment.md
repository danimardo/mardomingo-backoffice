# Evaluación: no hay favicon

- **Slug**: favicon-ausente
- **Created**: 2026-12-23
- **Source**: texto del propietario
- **Verdict**: valid
- **Severity**: low

## Report (verbatim or summarized)
La aplicación no tiene favicon. Uno original: M blanca sobre cuadrado verde redondeado, sin nada de Becall.

## Symptom
La pestaña muestra el icono genérico y `/favicon.ico` da 404.

## Reproduction
1. Abrir cualquier página.

## Suspected Code Paths
- `static/` solo contiene `fonts/`; `src/app.html` no declara iconos. No hay iconos heredados.

## Root Cause Hypothesis
Nunca se creó. Confianza alta.

## Proposed Remediation
**Preferred**: `static/favicon.svg`, `favicon.ico` (16, 32, 48) y `apple-touch-icon.png` (180), con `--primary-600` y el blanco; enlazados en `app.html`. La CSP ya permite `img-src 'self'`. Los PNG se generan con el Chromium de Playwright, sin dependencias nuevas.

**Files likely to change**: `static/`, `src/app.html`, una prueba HTTP.

**Tests to add or update**: HTTP: los tres ficheros responden 200 con su tipo y la portada los enlaza.

## Risks & Considerations
- Los colores van literales en el SVG (un favicon no lee los tokens); la prueba los compara con el token.

## Open Questions
Ninguna.
