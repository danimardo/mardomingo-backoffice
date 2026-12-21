# Predeterminados de una app

|                             |                                                                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/apps/secretario/predeterminados`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_apps_secretario_predeterminados__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-predet.dc.html` (escritorio)                                                                                      |
| **Fidelidad de la maqueta** | Completa.                                                                                                                         |

## Objetivo

Editar el documento que reciben las cuentas nuevas.

## Escritorio

- Cabecera con descripción, `textarea` JSON alto (16 rem), motivo + confirmación y botones «Guardar predeterminados» (primario) y «Copiar elementos de una cuenta a los predeterminados» (ghost).

## Móvil (390 px)

Una columna.

## Contenido

- Textos actuales.

## Componentes

`FormGrid`, textarea mono, `Button`.

## Estados

- JSON inválido: error bajo el campo.

## Cambios respecto a hoy

- Área JSON legible y botón de copiar visible.

## Pendiente o no observado

`/admin/apps/secretario/predeterminados/copiar` **no se ha diseñado** (no se revisó su captura): conservar la actual aplicándole los principios generales.
