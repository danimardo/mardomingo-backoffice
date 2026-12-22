# Detalle de usuario («Cuenta»)

|                             |                                                                                                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/usuarios/<id>`                                                                                                     |
| **Captura actual**          | `capturas/admin/admin_usuarios_usr_e2e_blocked__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-usuario.dc.html` (escritorio) · móvil `Admin-usuario-movil`                                                |
| **Fidelidad de la maqueta** | Completa para una cuenta bloqueada.                                                                                        |

## Objetivo

Ver el estado de una cuenta y actuar sobre ella.

## Escritorio

- Cabecera con email · rol y chip de estado; `Banner` de aviso «Aviso: Bloqueada».
- Dos columnas: **datos** (Saldo con total/disponible/deuda y «Ajustar saldo»; filtro de movimientos; Bolsas, Facturas, Datos fiscales, Pagos, Consumo de IA, Últimos movimientos) y **acciones** (Desbloquear, Rol tester, Sesiones).
- Cada acción: Motivo (obligatorio), «Confirmo esta acción», botón de acción y «Previsualizar» (ghost).

## Móvil (390 px)

Una columna: datos y luego acciones.

## Contenido

- Textos de vacío actuales («Sin bolsas.», «Sin facturas.»…).

## Componentes

`StatCard`, `FilterBar`, `FormGrid`, `Checkbox`, `Button`, `Chip`.

## Estados

- Cuenta no bloqueada: «Desbloquear» pasa a «Bloquear» (comportamiento actual; no capturado).
- Toda mutación pide motivo y deja entrada en auditoría.

## Cambios respecto a hoy

- Acciones agrupadas a un lado, no mezcladas con los datos.

## Pendiente o no observado

Variante con cuenta activa o con datos: no capturada.
