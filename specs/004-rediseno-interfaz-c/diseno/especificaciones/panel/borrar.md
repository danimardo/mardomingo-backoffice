# Borrar mi cuenta

|                             |                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/perfil/borrar`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_perfil_borrar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Panel-borrar.dc.html` (escritorio) · móvil `Panel-borrar-movil`                                       |
| **Fidelidad de la maqueta** | Completa.                                                                                                       |

## Objetivo

Confirmar un borrado irreversible con la información necesaria.

## Escritorio

- Dos zonas: tarjeta principal con borde de peligro y, a la derecha, tarjeta de apoyo «Aplicaciones afectadas».
- Principal: `Banner` de error con el aviso («Se borrará tu cuenta en todas las aplicaciones de Mardomingo… No se puede deshacer. No tienes créditos que perder.»), contraseña (4–6 col.) con «Mostrar», casilla de confirmación («Entiendo que pierdo mi saldo sin reembolso…») y botones «Borrar mi cuenta» (peligro) y «No borrar y volver a mi perfil» (ghost).
- Lateral: «Todavía no has usado ninguna aplicación.»

## Móvil (390 px)

Las dos zonas se apilan; botones a ancho completo, el ghost debajo.

## Contenido

- La frase de saldo («No tienes créditos que perder») cambia si hay saldo: usar la lógica actual.

## Componentes

`Banner`, `TextField`, `Checkbox`, `Button` peligro.

## Estados

- Contraseña incorrecta: error bajo el campo.
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- La acción destructiva queda separada visualmente de la cancelación.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
