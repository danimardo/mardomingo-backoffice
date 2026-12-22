# Recuperar la contraseña

|                             |                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/recuperar`                                                                                             |
| **Captura actual**          | `capturas/publicas/recuperar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-recuperar.dc.html` (escritorio)                                                        |
| **Fidelidad de la maqueta** | Completa.                                                                                                |

## Objetivo

Pedir un email con un enlace.

## Escritorio

- `AuthCard` de 27,5 rem: Título; «Te enviaremos un enlace para elegir una contraseña nueva.»; Email; botón «Enviar el enlace».

## Móvil (390 px)

Tarjeta a ancho completo.

## Contenido

- Textos actuales.

## Componentes

`AuthCard`, `TextField`, `Button`.

## Estados

- Envío correcto: mensaje neutro («si existe una cuenta…», comportamiento actual, para no revelar cuentas).
- Límite de envíos: mensaje actual.

## Cambios respecto a hoy

- Sin cambios de contenido; solo medidas y casillas.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
