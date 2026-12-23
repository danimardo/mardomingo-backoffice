# Implementation Plan: Precios, estadísticas y listados

**Branch**: `010-precios-listados` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Cambios de web sobre datos existentes: página de precios que compone `payments` y `pricing` en su ruta, rangos y gráficas en las estadísticas, divisores de columnas y orden en servidor en las listas largas. Sin dependencias nuevas, sin migración, sin API.

## Constitution Check

- Dinero: solo lectura; los ejemplos dividen enteros y redondean hacia abajo.
- Privacidad y seguridad: sin datos nuevos; columnas y sentido se validan contra una lista; no se expone modelo, margen ni coste.
- Mejora progresiva: orden, paginación, rangos y preguntas son enlaces, formularios GET o `<details>`.
- Sistema de diseño: solo tokens; `RangeShortcuts` promovido de `navigation/SegmentedControl` (ACTIVOS.md); `BarChart` propio.
- **Desviación que requiere aprobación**: la constitución (stack y principio IX) nombra LayerChart para las gráficas. Se usa un SVG propio porque la CSP (`style-src 'self'`) restringe los atributos `style` que LayerChart genera (no se ha probado en navegador) y porque así la gráfica se pinta sin JavaScript. Es reversible: solo cambia `ui/BarChart.svelte`. Si se acepta, conviene enmendar la constitución con `/speckit-constitution`; si no, sustituirlo.

## Architecture Check

- Aristas nuevas entre funcionalidades: ninguna. La ruta de precios llama a `publicPricePage` y a `payments.packsForSale`; el cálculo de ejemplos está en `lib/server/web/price-examples.ts`.
- Puro y compartido: `lib/shared/sorting.ts` y `lib/shared/date-ranges.ts`.
- Cada dueña ordena sus tablas: `accounts` (`searchUsers`), `audit` (`auditPage`), `credits` (`movementsPage`), `ai` (`consumptionPage`).

## Riesgos

- La rama 009 toca `/admin/estadisticas` y `/admin/usuarios` (+page.svelte): habrá conflictos pequeños al integrar; se conservan sus tarjetas y botones junto a estos cambios.
- Ordenar por tipo, estado o importe no usa índice: aceptable con el volumen previsto, sin medir.
- Aspecto de la página de precios y de las gráficas sin verificar en navegador.
