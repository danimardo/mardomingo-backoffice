# Crear cuenta

|                             |                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/registro`                                                                                                       |
| **Captura actual**          | `capturas/publicas/registro__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original           |
| **Maqueta**                 | `capturas/Main.dc.html` (escritorio) · oscuro `Registro-oscuro` · error `Registro-error` · móvil `Registro-movil` |
| **Fidelidad de la maqueta** | Completa, con estados.                                                                                            |

## Objetivo

Crear una cuenta aceptando los documentos legales.

## Escritorio

- `AuthCard`: Email; Contraseña con «Mostrar» (ayuda «Entre 8 y 128 caracteres.»); **Repite la contraseña** (campo nuevo, decisión del dueño); grupo «Documentos y edad» con cuatro casillas compactas (Términos, Privacidad, Uso aceptable, «Declaro tener al menos 18 años»); línea de versión («Versión 2026-10-11 de los tres documentos…»); «Crear cuenta» primario; «¿Ya tienes cuenta? Inicia sesión».
- Captcha: se mantiene el actual, entre las casillas y el botón.

## Móvil (390 px)

Igual a ancho completo.

## Contenido

- Las casillas siguen **separadas** (decisión del dueño) pero con menos altura.
- Las versiones de los documentos salen de las vigentes.

## Componentes

`AuthCard`, `TextField`, `Checkbox`, `Banner`, `ErrorSummary`, `Button`.

## Estados

- Error: `Banner` «Revisa N campos antes de continuar» + texto bajo cada campo (la maqueta `Registro-error`).
- Contraseñas distintas: «Las dos contraseñas deben ser iguales.»

## Cambios respecto a hoy

- Campo de confirmación de contraseña (nuevo). Hay que validar en servidor y añadir el texto en Paraglide.
- Casillas con color de marca y más compactas.

## Pendiente o no observado

Texto exacto del error de contraseña repetida: propuesto, confirmar.
