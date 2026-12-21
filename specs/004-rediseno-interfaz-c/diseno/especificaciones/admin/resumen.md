# Resumen de administración

|                             |                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin`                                                                                                    |
| **Captura actual**          | `capturas/admin/admin__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original           |
| **Maqueta**                 | `capturas/Admin-resumen.dc.html` (escritorio) · móvil `Admin-resumen-movil` · oscuro `Admin-resumen-oscuro` |
| **Fidelidad de la maqueta** | Completa.                                                                                                   |

## Objetivo

Ver alertas, estado del freno de coste y número de cuentas.

## Escritorio

- Barra lateral de administración con grupos Operación (Resumen, Usuarios, Facturación, Estadísticas), Plataforma (Apps, Anuncios, Legal) y Control (Economía, Protecciones, Auditoría).
- Tres tarjetas de dato: Alertas activas (0, «No hay alertas activas.»), Freno de coste (Inactivo, «El freno no está activo.» + botón «Protecciones»), Cuentas registradas (6, enlaces Usuarios · Auditoría).

## Móvil (390 px)

La barra lateral pasa a barra inferior desplazable; las tarjetas se apilan.

## Contenido

- Cifras de la web actual en vivo, no las de la maqueta.

## Componentes

`AdminSidebar`, `PageHeader`, `StatCard`.

## Estados

- Con alertas: lista bajo la tarjeta de alertas (no capturado).
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Navegación lateral y datos con peso visual.

## Pendiente o no observado

Estado con alertas activas: no capturado.
