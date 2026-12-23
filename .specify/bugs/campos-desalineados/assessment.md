# Evaluación: campos desalineados en una misma fila

- **Slug**: campos-desalineados
- **Created**: 2026-12-23
- **Source**: texto del propietario y captura de `/panel/perfil`
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)
En facturación (Código postal, Ciudad, País), `/panel/consumo` y `/panel/movimientos` hay campos desalineados.

## Symptom
Los controles de una misma fila quedan a distinta altura cuando sus etiquetas (o ayudas) ocupan distinto número de líneas.

## Reproduction
1. Abrir `/panel/perfil` con ancho de escritorio.
2. «Código postal» ocupa 2 líneas, «Ciudad» 1 y «País (código de dos letras)» 3.

## Suspected Code Paths
- `src/lib/components/ui/FormGrid.svelte` y `FilterBar.svelte` — cada celda apila etiqueta y control por su cuenta.
- `FilterBar.svelte` — además coloca el botón con un margen calculado para etiquetas de una línea.

## Root Cause Hypothesis
La fila no comparte pistas para etiqueta, control y mensajes: cada campo es una columna flex independiente. Confianza alta.

## Proposed Remediation
**Preferred**: rejilla con `subgrid`: cada campo ocupa cuatro pistas (etiqueta, control, ayuda, error) compartidas por toda la fila. Los campos marcan sus partes con `data-field`/`data-part`; la regla vive una sola vez en `app.css` (clase `field-rows`) y la usan `FormGrid` y `FilterBar` (que pasa de flex a grid).

**Alternatives**: acortar etiquetas (no resuelve otros anchos); alinear abajo (se rompe con ayudas y errores).

**Files likely to change**: `app.css`, `FormGrid`, `FilterBar`, `TextField`, `Select`, `Textarea`, `PasswordField`, `FileField`, sus pruebas y un E2E de alineación.

**Tests to add or update**: E2E que mida la posición vertical de los controles de una misma fila a varios anchos.

## Risks & Considerations
- Afecta a todos los formularios, administración incluida: revisar con capturas.
- En `FilterBar` los campos dejan de estirarse en flex: cambia el reparto de anchos.

## Open Questions
Ninguna.
