# Confirmar el email

|                             |                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/verificar`                                                                                             |
| **Captura actual**          | `capturas/publicas/verificar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-verificar.dc.html` (escritorio)                                                        |
| **Fidelidad de la maqueta** | Completa solo para el estado de enlace no válido.                                                        |

## Objetivo

Informar de que el enlace no sirve y ofrecer el siguiente paso.

## Escritorio

- `AuthCard` con título y `Banner` de aviso «Este enlace no es válido. Pide uno nuevo.» con enlace «Pedir un enlace nuevo».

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

Estado de éxito (email confirmado) no capturado: conservar el actual.
