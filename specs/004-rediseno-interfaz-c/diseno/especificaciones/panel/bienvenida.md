# Bienvenida

|                             |                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Ruta**                    | `/panel/bienvenida`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_bienvenida__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-bienvenida.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                                    |

## Objetivo

Confirmar el alta y orientar al primer uso.

## Escritorio

- Tarjeta centrada de 34 rem: `Banner` de éxito («Tu email … está confirmado. Tu cuenta ya está lista.»), nota «Tu cuenta no incluye créditos de bienvenida…», «Próximos pasos» con `StepList` («Inicia sesión con tu email en la app que quieras usar.») y botón primario «Tu cuenta».

## Móvil (390 px)

Misma tarjeta a ancho completo.

## Contenido

- Conservar los textos actuales; la nota de créditos solo aparece si no hay bienvenida con créditos.

## Componentes

`Banner`, `StepList`, `Button`.

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Los pasos pasan a lista numerada.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
