# Preferencias de apariencia

|                             |                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/preferencias`                                                                                             |
| **Captura actual**          | `capturas/publicas/preferencias__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-preferencias.dc.html` (escritorio)                                                        |
| **Fidelidad de la maqueta** | Completa.                                                                                                   |

## Objetivo

Elegir Sistema, Claro u Oscuro (se guarda en el navegador).

## Escritorio

- Tarjeta de 40 rem con título, texto («Elige cómo se ve la aplicación. La elección se guarda en este navegador.») y tres `rc-opt` en rejilla: Sistema, Claro, Oscuro, cada una con una línea de ayuda.

## Móvil (390 px)

Las tres opciones se apilan.

## Contenido

- Las ayudas de cada opción («Sigue tu dispositivo», «Fondo claro», «Fondo oscuro») son **propuesta**.
- El selector del pie sigue igual.

## Componentes

`OptionGroup` (radio) con variante de tarjeta.

## Estados

- Opción activa con borde de marca y fondo tenue.

## Cambios respecto a hoy

- De tres botones sueltos a tarjetas seleccionables.

## Pendiente o no observado

Textos de ayuda de cada opción: propuestos.
