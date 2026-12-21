# Iniciar sesión

|                             |                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/login`                                                                                                    |
| **Captura actual**          | `capturas/publicas/login__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original        |
| **Maqueta**                 | `capturas/Publica-login.dc.html` (escritorio) · móvil `Publica-login-movil` · oscuro `Publica-login-oscuro` |
| **Fidelidad de la maqueta** | Completa.                                                                                                   |

## Objetivo

Entrar con email y contraseña.

## Escritorio

- `AuthCard` opaca de 27,5 rem centrada bajo la cabecera.
- Título, Email (obligatorio), Contraseña con «Mostrar», «Entrar» primario a ancho completo, y en una fila «He olvidado mi contraseña» (izquierda) / «Crear una cuenta» (derecha, en negrita).

## Móvil (390 px)

Tarjeta a ancho completo con 16 px de margen; los dos enlaces se apilan si no caben.

## Contenido

- Textos actuales.

## Componentes

`AuthCard`, `TextField`, `Button`.

## Estados

- Error de credenciales, cuenta bloqueada y límite de intentos: usar los mensajes actuales dentro de un `Banner` de error sobre el formulario.

## Cambios respecto a hoy

- Los dos enlaces dejan de ocupar dos líneas.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
