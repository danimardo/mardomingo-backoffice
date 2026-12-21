# Documentos legales (administración)

|                             |                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/legal`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_legal__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-legal.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                               |

## Objetivo

Ver versiones vigentes y publicar una nueva.

## Escritorio

- Tabla de versiones vigentes (documento mono, versión, chip «Exige reaceptación»).
- Tarjeta «Publicar una versión»: Documento (6), Versión (6), Contenido en Markdown (textarea 12), dos casillas y «Publicar».

## Móvil (390 px)

Tabla en tarjetas; formulario en una columna.

## Contenido

- Una versión publicada no se edita (texto actual).

## Componentes

`DataTable`, `Chip`, `FormGrid`, `Checkbox`.

## Estados

- Error de versión duplicada: mensaje actual.

## Cambios respecto a hoy

- Versiones en tabla en vez de líneas de texto.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
