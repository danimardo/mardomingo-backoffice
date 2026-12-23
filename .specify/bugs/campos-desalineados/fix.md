# Arreglo: filas de formulario alineadas

- **Slug**: campos-desalineados
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary
Los campos de una fila comparten pistas (`subgrid`) para etiqueta, control, ayuda y error. `FilterBar` pasa de flex a rejilla y deja de calcular a mano la posición del botón.

## Changes
| File | Change | Notes |
|------|--------|-------|
| `src/app.css` | añadido | regla `field-rows`, una sola vez |
| `components/ui/FormGrid.svelte`, `FilterBar.svelte` | modificados | usan `field-rows` |
| `TextField`, `Select`, `Textarea`, `FileField`, `PasswordField` | modificados | `data-field` y `data-part` |
| `FilterBar.component.test.ts`, `e2e/interfaz-campos-menu.spec.ts` | pruebas | |

## Tests Added or Updated
- E2E: controles de una misma fila a la misma altura en perfil, consumo, movimientos y facturas a 320, 390, 768, 1024 y 1440 px, sin desbordamiento; sin huecos extra entre campos apilados.

## Deviations from Assessment
- La separación entre filas pasó del `row-gap` al margen de cada celda: con `subgrid`, el hueco se sumaba entre pistas vacías (visto en las capturas).
- Las reglas necesitan `:root` delante para ganar al `display` propio de cada campo.
- En `FilterBar` los campos ya no se estiran en flex: columnas de 14 rem como mínimo.
