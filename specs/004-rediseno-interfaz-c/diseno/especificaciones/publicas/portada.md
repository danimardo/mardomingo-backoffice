# Portada

|                             |                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/`                                                                                                   |
| **Captura actual**          | `capturas/publicas/inicio__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-portada.dc.html` (escritorio) · móvil `Publica-portada-movil`                       |
| **Fidelidad de la maqueta** | Parcial: estructura completa; textos de «Bajo el capó» y de las preguntas frecuentes son marcadores.  |

## Objetivo

Explicar la propuesta y llevar a crear cuenta.

## Escritorio

- `LandingHero` (cristal): título «Cuenta Mardomingo», «Pagas solo por lo que usas. Un saldo para todas tus apps.», botones «Crear cuenta» (primario) y «Entrar», línea «Sin suscripciones · Sin permanencia · Un saldo para todas las apps» y la maqueta «Tu panel» (saldo 1.250 y barras de consumo Transcripciones/Resúmenes/Consultas).
- «Entras una vez».
- «Bajo el capó»: rejilla de 8 funciones (`FeatureGrid`).
- Tarjeta de la app Secretario AI.
- Preguntas frecuentes con `Faq` (5 preguntas).

## Móvil (390 px)

El hero reduce el título a 2,5 rem; la rejilla pasa a 2 columnas.

## Contenido

- **Conservar los textos reales** de las 8 funciones y de las 5 preguntas de la web actual: la maqueta tiene marcadores «Función n» y «Pregunta n de 5».
- La maqueta del panel de la portada es ilustrativa.

## Componentes

`LandingHero`, `FeatureGrid`, `Faq`, `Button`, `Banner`.

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Hero con jerarquía; preguntas con acordeón sin JS.

## Pendiente o no observado

Textos de funciones y preguntas: no transcritos; ver captura `publicas/inicio__escritorio.png`.
