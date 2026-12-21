# Mis apps

|                             |                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Ruta**                    | `/panel/apps`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_apps__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-apps.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa para una app.                                                                                 |

## Objetivo

Mostrar las apps y descargar la de escritorio.

## Escritorio

- Cabecera.
- Tarjeta por app: nombre, estado de uso («Todavía no has usado.») y botón «Descargar Secretario AI» (secundario) a la derecha.

## Móvil (390 px)

El botón pasa debajo, a ancho completo.

## Contenido

- Si hay uso, mostrar los datos de uso actuales (no capturado).

## Componentes

`PageHeader`, `Button`.

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Tarjeta con jerarquía clara en lugar de párrafo suelto.

## Pendiente o no observado

Estado con uso real: no capturado.
