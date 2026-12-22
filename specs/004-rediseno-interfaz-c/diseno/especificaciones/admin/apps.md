# Aplicaciones

|                             |                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Ruta**                    | `/admin/apps`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_apps__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-apps.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Completa.                                                                                              |

## Objetivo

Listar apps y crear una nueva.

## Escritorio

- Tarjeta «Apps» con tabla (nombre enlazado + chip de estado).
- Tarjeta «Nueva app»: Identificador (4 col., ayuda de formato), Nombre (4), Email de soporte (4), Descripción (12), JSON en cuatro `textarea` de 6 col., casilla «Confirmo la creación» y «Crear app».

## Móvil (390 px)

Una columna.

## Contenido

- Reglas de slug y ayudas actuales.

## Componentes

`FormGrid`, `DataTable`, `Chip`, `Button`.

## Estados

- Error de JSON inválido bajo el campo.

## Cambios respecto a hoy

- Campos JSON en `textarea` mono (antes `input` de una línea que recortaba el contenido).

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
