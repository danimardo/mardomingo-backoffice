# Arreglo: favicon propio

- **Slug**: favicon-ausente
- **Fixed**: 2026-12-23
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary
Letra M blanca sobre cuadrado verde redondeado (`--primary-600`), dibujada como trazado propio. No había iconos heredados en `static/` ni en `app.html`.

## Changes
| File | Change | Notes |
|------|--------|-------|
| `static/favicon.svg`, `favicon.ico`, `apple-touch-icon.png` | añadidos | ICO de 16, 32 y 48; PNG de 180 sin esquinas redondeadas (iOS las recorta) |
| `src/app.html` | modificado | tres enlaces |
| `tests/http/favicon.test.ts` | prueba | |

## Deviations from Assessment
- El servidor de estáticos no pone `Content-Type` a `.ico`; la prueba lo recoge. Los navegadores reconocen el icono por su contenido.
