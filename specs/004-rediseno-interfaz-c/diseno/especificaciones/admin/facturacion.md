# Facturación y exportación contable

|                             |                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/facturacion`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_facturacion__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-facturacion.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Parcial: solo el estado sin periodo.                                                                          |

## Objetivo

Ver el informe de un periodo.

## Escritorio

- `FilterBar` con Desde y Hasta (AAAA-MM-DD, 3 col.) y «Ver periodo» primario.
- `EmptyState` «Indica un periodo válido para ver el informe.»

## Móvil (390 px)

Una columna. Los campos de 2–4 columnas pasan a media fila o a ancho completo según la regla de principios §3. Las tablas pasan a tarjetas por fila.

## Contenido

- Texto de cabecera actual conservado.

## Componentes

`FilterBar`, `EmptyState`.

## Estados

- Con periodo: informe (ventas, resumen mensual, coste de IA): no capturado.

## Cambios respecto a hoy

- Fechas cortas en una sola fila.

## Pendiente o no observado

Informe con datos y exportación: no capturados; conservar los actuales.
