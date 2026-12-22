# Confirmar la nueva dirección

|                             |                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/email/confirmar`                                                                                             |
| **Captura actual**          | `capturas/publicas/email_confirmar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-direccion.dc.html` (escritorio)                                                              |
| **Fidelidad de la maqueta** | Completa solo para el estado de enlace no válido.                                                              |

## Objetivo

Informar de que el enlace no sirve y ofrecer el siguiente paso.

## Escritorio

- `AuthCard` con título y `Banner` de aviso «El enlace no es válido o ya se ha usado.»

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

Estado de éxito no capturado: conservar el actual.
