# Precios orientativos

|                             |                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Ruta**                    | `/precios`                                                                                             |
| **Captura actual**          | `capturas/publicas/precios__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-precios.dc.html` (escritorio)                                                        |
| **Fidelidad de la maqueta** | Parcial: solo estado sin operaciones.                                                                  |

## Objetivo

Mostrar precios orientativos de las operaciones.

## Escritorio

- Cabecera; `Banner` informativo; tarjeta con `EmptyState` («Todavía no hay operaciones con precio. Vuelve pronto.») y «Crear cuenta».

## Móvil (390 px)

Ancho completo.

## Contenido

- El texto del aviso informativo de la maqueta es **aproximado**: usar el actual.

## Componentes

`Banner`, `EmptyState`, `DataTable`.

## Estados

- Con operaciones: tabla (no capturada).

## Cambios respecto a hoy

- Aviso con tono informativo.

## Pendiente o no observado

Tabla con precios: no capturada; conservar la actual con `DataTable` rediseñada.
