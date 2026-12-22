# Ajuste de saldo

|                             |                                                                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/usuarios/<id>/ajuste`                                                                                                     |
| **Captura actual**          | `capturas/admin/admin_usuarios_usr_e2e_blocked_ajuste__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-ajuste.dc.html` (escritorio)                                                                                      |
| **Fidelidad de la maqueta** | Completa.                                                                                                                         |

## Objetivo

Sumar o restar créditos con motivo.

## Escritorio

- Tarjeta de resumen (cuenta, estado, saldo total · deuda, disponible gratuita · comprada).
- Tarjeta de formulario en rejilla: Créditos (3 col.), Tipo (3), Bolsa (3), Vence el (3), Motivo (9) y la casilla de confirmación (3). Botones «Ver vista previa» (secundario) y «Aplicar ajuste» (primario).

## Móvil (390 px)

Campos a media fila o ancho completo.

## Contenido

- Reglas actuales: entero entre 1 y 100.000; un ingreso liquida primero la deuda; la resta no puede superar el disponible; «Vence el» solo para bolsa gratuita y fecha futura.

## Componentes

`FormGrid`, `TextField`, `Select`, `Checkbox`, `Button`.

## Estados

- Error de validación por campo.

## Cambios respecto a hoy

- Cuatro campos cortos en una fila en vez de cuatro filas de ancho completo.

## Pendiente o no observado

Nada. Todo el contenido sale de la captura.
