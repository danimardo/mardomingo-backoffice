# Usuarios

|                             |                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/usuarios`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_usuarios__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-usuarios.dc.html` (escritorio)                                                             |
| **Fidelidad de la maqueta** | Parcial: una fila de ejemplo.                                                                              |

## Objetivo

Buscar cuentas y abrirlas.

## Escritorio

- `FilterBar` con «Email o identificador» y «Buscar».
- Tabla: Email, Rol, Estado (chip), «Ver cuenta». Paginación.

## Móvil (390 px)

Tarjetas por fila.

## Contenido

- Estados con chip y texto («Bloqueada»).

## Componentes

`FilterBar`, `DataTable`, `Chip`, `Pagination`.

## Estados

- Sin resultados: `EmptyState`.

## Cambios respecto a hoy

- Lista con jerarquía y estado visible.

## Pendiente o no observado

Roles y estados posibles distintos de `user`/`Bloqueada`: no capturados.
