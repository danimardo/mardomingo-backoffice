# Sesiones

|                             |                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/sesiones`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_sesiones__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-sesiones.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa para una sesión.                                                                                  |

## Objetivo

Ver desde dónde está abierta la cuenta.

## Escritorio

- Cabecera con la nota «La IP se muestra aproximada».
- Una tarjeta por sesión: título «Navegador», chip «Esta sesión» a la derecha y tres datos en fila (Abierta, Último uso, IP aproximada).

## Móvil (390 px)

Los tres datos se apilan.

## Contenido

- Abierta: fecha de apertura; Último uso: «Sin uso registrado» si no hay; IP aproximada con tipografía mono.

## Componentes

`PageHeader`, `Chip`, `StatCard`/`rc-stat`.

## Estados

- Varias sesiones: una tarjeta por sesión (no capturado, ver pendiente).
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Datos en rejilla en lugar de lista de texto.

## Pendiente o no observado

Captura con una sola sesión. Si existe acción «Cerrar sesión» por fila, **no se ve en la captura**: conservar el comportamiento actual.
