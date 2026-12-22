# Economía

|                             |                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/admin/economia`                                                                                          |
| **Captura actual**          | `capturas/admin/admin_economia__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Admin-economia.dc.html` (escritorio) · móvil `Admin-economia-movil`                              |
| **Fidelidad de la maqueta** | Completa.                                                                                                  |

## Objetivo

Cambiar parámetros económicos con motivo y auditoría.

## Escritorio

- Tarjeta «Parámetros globales» con 9 `SettingRow` plegables (nombre mono, valor, «Cambiar»). Al abrir: descripción, Nuevo valor (4 col.), Motivo (8), «Confirmo este cambio», «Previsualizar cambio» y «Guardar».
- Tarjeta «Paquetes de crédito» **solo lectura** (tabla Paquete, Precio con IVA, Bonificación, A la venta).
- Tarjeta «Tipo de cambio USD a EUR» (tipo vigente 920000 ppm, campos y tres botones).
- Tarjeta «Precio orientativo manual».

## Móvil (390 px)

Filas plegables a ancho completo; tabla en tarjetas.

## Contenido

- Parámetros y descripciones: min_balance_to_operate, max_debt, daily_cap_no_purchase, hold_ttl_seconds, global_daily_free_cost_brake_eur, openrouter_balance_alert_usd, model_price_change_alert_pct, price_reference_window_days, price_reference_min_samples. **Valores en vivo, no los de la maqueta.**
- Cada cambio sigue pidiendo motivo y confirmación.

## Componentes

`SettingRow`, `FormGrid`, `DataTable`, `Checkbox`, `Button`.

## Estados

- Sin JS: `<details>` abre y cierra con el teclado.
- Error de validación por campo, con la fila abierta.

## Cambios respecto a hoy

- La captura actual mide 4 328 px de alto; la maqueta ronda los 2 200 px (estimación por el alto del tablero, no medida).
- La información de cada parámetro se lee de un vistazo.

## Pendiente o no observado

En el HTML cada fila sigue siendo un formulario independiente (un envío por parámetro), como hoy.
