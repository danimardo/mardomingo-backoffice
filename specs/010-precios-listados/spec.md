# Feature Specification: Precios, estadísticas y listados

**Feature Branch**: `010-precios-listados`
**Created**: 2026-12-23
**Status**: Implementada; pendiente de verificación E2E y visual
**Requisitos**: BE-FR-113 a BE-FR-116 (`Historias.md` 5.21)

## Historias de usuario

### US1 (P1). El visitante decide qué paquete comprar

Entra en `/precios` y ve primero los paquetes, uno destacado, con ejemplos de para qué da cada uno; debajo, el coste por operación y las preguntas frecuentes.

Aceptación: CA1 a CA3 de BE-FR-113.

### US2 (P2). El administrador elige el periodo y lo ve en gráficas

Usa un rango de un clic o dos selectores de fecha y lee ingresos, costes y coste por grupo en gráficas con su tabla equivalente.

Aceptación: CA1 y CA2 de BE-FR-114.

### US3 (P2). Ordenar y recorrer las listas largas

Ordena por un encabezado y pasa de página, también sin JavaScript y en un móvil de 320 px. Las columnas de todas las tablas se distinguen.

Aceptación: BE-FR-115 y CA1 y CA2 de BE-FR-116.

## Casos límite

- Sin paquetes, sin operaciones o sin costes típicos.
- Compra simulada en producción para un rol sin permiso.
- Periodo inválido; rango de más de 400 días (la gráfica solo dibuja los días con datos).
- Columna o sentido desconocidos en la URL: se usa el orden por defecto.

## Fuera de alcance

API, esquema y migraciones; gráficas del panel de usuario (BE-FR-49.5); las listas de la ficha de cuenta (ya paginadas, con orden por fecha).
