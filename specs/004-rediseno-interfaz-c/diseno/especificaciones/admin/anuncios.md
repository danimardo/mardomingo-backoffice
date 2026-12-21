# Anuncios

|                             |                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/anuncios`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_anuncios__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-anuncios.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                                  |

## Objetivo

Crear, editar y listar anuncios.

## Escritorio

- Tarjeta «Nuevo anuncio» en rejilla: Aplicación (4), Nivel (2), Versión mínima (3), Versión máxima (3), Mensaje (12), Enlace (12), Inicio (4), Fin (4); botones «Previsualizar» y «Crear anuncio» (primario).
- «Editar un anuncio» plegable (`<details>`) con los mismos campos.
- Lista de anuncios o `EmptyState` «No hay anuncios todavía.»

## Móvil (390 px)

Una columna.

## Contenido

- Las fechas son UTC (formato AAAA-MM-DDTHH:MM) como indica el texto actual.

## Componentes

`FormGrid`, `Select`, `Button`, `EmptyState`.

## Estados

- Error de fecha por campo.

## Cambios respecto a hoy

- Los 8 campos pasan de 8 filas a 3.

## Pendiente o no observado

Lista con anuncios: no capturada.
