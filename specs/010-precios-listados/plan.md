# Implementation Plan: Precios, estadísticas y listados

**Branch**: `010-precios-listados` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Cambios de web sobre datos existentes: página de precios que compone `payments` y `pricing` en su ruta, rangos y gráficas en las estadísticas, divisores de columnas y orden en servidor en las listas largas. Sin dependencias nuevas, sin migración, sin API.

## Constitution Check

- Dinero: solo lectura; los ejemplos dividen enteros y redondean hacia abajo.
- Privacidad y seguridad: sin datos nuevos; columnas y sentido se validan contra una lista; no se expone modelo, margen ni coste.
- Mejora progresiva: orden, paginación, rangos y preguntas son enlaces, formularios GET o `<details>`.
- Sistema de diseño: solo tokens; `RangeShortcuts` promovido de `navigation/SegmentedControl` (ACTIVOS.md); `BarChart` propio.
- **Gráficas propias (aprobado el 2026-12-24)**: se usa un SVG propio (`ui/BarChart.svelte`), pintado en el servidor, porque funciona sin JavaScript y con la CSP (`style-src 'self'`); que LayerChart chocara con la CSP no se llegó a probar. Constitución enmendada (3.4.0) y dependencia `layerchart` retirada.

## Architecture Check

- Aristas nuevas entre funcionalidades: ninguna. La ruta de precios llama a `publicPricePage` y a `payments.packsForSale`; el cálculo de ejemplos está en `lib/server/web/price-examples.ts`.
- Puro y compartido: `lib/shared/sorting.ts` y `lib/shared/date-ranges.ts`.
- Cada dueña ordena sus tablas: `accounts` (`searchUsers`), `audit` (`auditPage`), `credits` (`movementsPage`), `ai` (`consumptionPage`).

## Riesgos

- La rama 009 toca `/admin/estadisticas` y `/admin/usuarios` (+page.svelte): habrá conflictos pequeños al integrar; se conservan sus tarjetas y botones junto a estos cambios.
- Ordenar por tipo, estado o importe no usa índice: aceptable con el volumen previsto, sin medir.
- Aspecto de la página de precios y de las gráficas sin verificar en navegador.
