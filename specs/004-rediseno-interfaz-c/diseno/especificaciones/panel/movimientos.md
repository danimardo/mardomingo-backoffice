# Movimientos

|                             |                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/movimientos`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_movimientos__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-movimientos.dc.html` (escritorio) · móvil `Panel-movimientos-movil`                           |
| **Fidelidad de la maqueta** | Parcial: la captura solo muestra el estado vacío; la tabla con datos y sus columnas son propuesta.            |

## Objetivo

Consultar y exportar el histórico de compras, consumo y ajustes.

## Escritorio

- Cabecera con «Descargar CSV» (secundario) a la derecha: es una acción de exportación, no la primaria.
- `FilterBar` en una fila que envuelve: Desde, Hasta, App, Orden y «Aplicar filtros» (primario). Formulario GET; funciona sin JS.
- Tabla con Fecha, Concepto, App y Créditos (alineado a la derecha, `+` verde / `−` rojo con símbolo, no solo color).
- Paginación bajo la tabla.

## Móvil (390 px)

Filtros en dos columnas. La tabla pasa a tarjetas: cada una con los pares Fecha / Concepto / App / Créditos.

## Contenido

- Filtros actuales: Desde y Hasta con formato dd/mm/aaaa, App («Todas las apps»), Orden («Más recientes primero»).
- Estado vacío actual: «Todavía no hay datos — Cuando haya movimientos o consumo, aparecerán aquí.»

## Componentes

`PageHeader`, `FilterBar`, `TextField`, `Select`, `Button`, `DataTable`, `Pagination`, `EmptyState`.

## Estados

- Vacío con el texto actual (en la maqueta con el interruptor `vacio`).
- Filtro sin resultados: mismo `EmptyState` con «Prueba a cambiar los filtros» (**texto propuesto**, a confirmar).
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Los filtros pasan de apilados a una fila compacta.
- El botón de CSV sale del flujo del formulario.

## Pendiente o no observado

Columnas y formato de la tabla con datos: la captura no las muestra. Mantener las columnas actuales de la web; la maqueta es una propuesta orientativa.
