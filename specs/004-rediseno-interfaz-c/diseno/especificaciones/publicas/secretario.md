# Secretario AI (ficha pública)

|                             |                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/apps/secretario`                                                                                             |
| **Captura actual**          | `capturas/publicas/apps_secretario__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Publica-secretario.dc.html` (escritorio) · móvil `Publica-secretario-movil`                          |
| **Fidelidad de la maqueta** | Completa.                                                                                                      |

## Objetivo

Explicar cómo empezar y descargar.

## Escritorio

- Cabecera: «Secretario AI» y botón primario «Descargar Secretario AI» a la derecha.
- Dos tarjetas en fila que envuelven: «Cómo empezar» (3 pasos con `StepList` y «Crear cuenta» secundario) y «Si Windows muestra un aviso al abrir el instalador» (texto + 2 pasos).
- Pie con «¿Dudas? Escríbenos a soporte@mardomingo.com.» y «Volver al inicio».

## Móvil (390 px)

Las tarjetas se apilan; el botón de descarga va bajo el título.

## Contenido

- Textos actuales íntegros (ver captura).

## Componentes

`PageHeader`, `StepList`, `Button`.

## Estados

- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- La acción principal (descargar) sube a la cabecera; antes estaba entre párrafos.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
