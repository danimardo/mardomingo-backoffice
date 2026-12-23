# Arreglo: el menú «Cuenta» se cierra

- **Slug**: menu-cuenta-abierto
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary
El `<details>` se cierra al pulsar un enlace, al pulsar fuera y con Escape (devolviendo el foco al botón). Sin JavaScript no cambia.

## Changes
| File | Change | Notes |
|------|--------|-------|
| `src/lib/components/layout/AccountMenu.svelte` | modificado | manejadores en `window` y en los enlaces |
| `src/lib/components/layout/AccountMenu.component.test.ts` | pruebas | tres formas de cierre |
| `e2e/interfaz-campos-menu.spec.ts` | añadido | con y sin JavaScript |

## Tests Added or Updated
- Componente: se cierra al elegir, fuera (no dentro) y con Escape.
- E2E: lo mismo en navegador, y apertura/cierre nativos sin JavaScript.

## Deviations from Assessment
Ninguna.
