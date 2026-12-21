# Facturas

|                             |                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/facturas`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_facturas__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-facturas.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Parcial: solo estado vacío.                                                                                |

## Objetivo

Localizar y descargar facturas.

## Escritorio

- Cabecera sin acciones.
- `FilterBar`: Tipo («Todos los tipos»), Orden, «Aplicar».
- Tarjeta con `EmptyState`.

## Móvil (390 px)

Una columna. Los campos de 2–4 columnas pasan a media fila o a ancho completo según la regla de principios §3. Las tablas pasan a tarjetas por fila.

## Contenido

- Estado vacío actual, mismo texto que Movimientos.

## Componentes

`PageHeader`, `FilterBar`, `Select`, `EmptyState`, `DataTable`.

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Filtros compactos.

## Pendiente o no observado

Lista con facturas: no capturada; conservar la actual con `DataTable`.
