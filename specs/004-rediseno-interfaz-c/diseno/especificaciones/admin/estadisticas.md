# Estadísticas

|                             |                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/estadisticas`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_estadisticas__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-estadisticas.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Parcial: solo el estado sin periodo.                                                                           |

## Objetivo

Consultar ingresos, coste de IA, margen y embudo.

## Escritorio

- Tarjeta de filtros en rejilla: Desde, Hasta, Aplicación (slug), Operación (clave), Agrupar por, Embudo (3 col. cada uno), nota sobre los filtros y «Ver periodo».
- `EmptyState` «Indica un periodo válido…».

## Móvil (390 px)

Una columna. Los campos de 2–4 columnas pasan a media fila o a ancho completo según la regla de principios §3. Las tablas pasan a tarjetas por fila.

## Contenido

- Regla: lo que no tiene datos se muestra como «sin datos», nunca como cero (texto actual).

## Componentes

`FormGrid`, `Select`, `EmptyState`.

## Estados

- Con datos: no capturado.

## Cambios respecto a hoy

- Seis filtros en dos filas, no en seis.

## Pendiente o no observado

Gráficos y tablas del informe: no capturados.
