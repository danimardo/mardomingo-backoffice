# No se puede iniciar sesión desde la app

|                             |                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/autorizar`                                                                                             |
| **Captura actual**          | `capturas/publicas/autorizar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-autorizar.dc.html` (escritorio)                                                        |
| **Fidelidad de la maqueta** | Completa solo para el estado de enlace no válido.                                                        |

## Objetivo

Informar de que el enlace no sirve y ofrecer el siguiente paso.

## Escritorio

- `AuthCard` con título y `Banner` de **error** «El enlace que ha abierto la app no es válido. Vuelve a la app y pulsa «Iniciar sesión» otra vez.»

## Móvil (390 px)

Tarjeta a ancho completo.

## Contenido

- Textos actuales.

## Componentes

`AuthCard`, `Banner`.

## Estados

- Solo este estado está capturado.

## Cambios respecto a hoy

- Aviso con tono semántico (aviso o error) y punto de color.

## Pendiente o no observado

`/autorizar/<id>` (pantalla de autorización con enlace válido) **no está capturada**: conservar la actual con `AuthCard`.
