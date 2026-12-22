# Ficha de app («Secretario AI»)

|                             |                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/apps/secretario`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_apps_secretario__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-app.dc.html` (escritorio)                                                                         |
| **Fidelidad de la maqueta** | Completa en estructura; alto de la maqueta aproximado.                                                            |

## Objetivo

Configurar datos, versiones, operaciones, mantenimiento, inicio de sesión por navegador y límites.

## Escritorio

- Cabecera con slug · estado y enlaces «Predeterminados de la app» y «Aplicaciones».
- Seis tarjetas: Datos de la aplicación, Versiones, Nueva operación, Mantenimiento, Inicio de sesión por el navegador, Sobrescrituras de límites. Cada una con su motivo, casilla de confirmación y botón.

## Móvil (390 px)

Una columna.

## Contenido

- Valores y JSON actuales; en la maqueta son los de la captura (enlaces, esquema de sincronización, versiones 4.0.0).

## Componentes

`FormGrid`, `Checkbox`, `Button`, textarea mono.

## Estados

- Mantenimiento activo: `Banner` visible (no capturado).

## Cambios respecto a hoy

- Cada bloque en su tarjeta con título; los JSON en `textarea`.

## Pendiente o no observado

La captura muestra un selector «Tipo» de operación sin opciones visibles: conservar las actuales.
