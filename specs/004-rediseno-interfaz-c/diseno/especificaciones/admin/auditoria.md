# Auditoría

|                             |                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/auditoria`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_auditoria__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-auditoria.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                                   |

## Objetivo

Consultar el registro de acciones.

## Escritorio

- `FilterBar`: Entidad, Acción, Desde, Hasta, «Filtrar».
- Tabla: Fecha, Acción (mono), Entidad, Motivo, Detalle (mono). Paginación.

## Móvil (390 px)

Tarjetas por fila.

## Contenido

- Las entradas no se editan ni se borran (texto actual).

## Componentes

`FilterBar`, `DataTable`, `Pagination`.

## Estados

- Sin entradas: `EmptyState`.

## Cambios respecto a hoy

- Filtros en una fila.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
