# Consumo

|                             |                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/consumo`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_consumo__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-consumo.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Parcial: solo estado vacío.                                                                               |

## Objetivo

Ver el gasto por app y operación.

## Escritorio

- Cabecera sin acciones.
- `FilterBar` igual que Movimientos (Desde, Hasta, App, Orden, «Aplicar filtros»). **Sin** botón CSV (la web actual no lo ofrece en esta pantalla).
- Tarjeta con `EmptyState`.

## Móvil (390 px)

Una columna. Los campos de 2–4 columnas pasan a media fila o a ancho completo según la regla de principios §3. Las tablas pasan a tarjetas por fila.

## Contenido

- Estado vacío actual: «Todavía no hay datos — Cuando haya movimientos o consumo, aparecerán aquí.»

## Componentes

`PageHeader`, `FilterBar`, `EmptyState`, `DataTable` (cuando haya datos).

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Filtros compactos en una fila.

## Pendiente o no observado

La tabla con datos de consumo no está capturada: **conservar la actual**, aplicándole `DataTable` rediseñada.
