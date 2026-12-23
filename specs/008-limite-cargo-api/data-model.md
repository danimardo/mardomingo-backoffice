# Data model: 008

## `ai_operations` (dueña: `ai`)

| Columna nueva          | Tipo                       | Regla                                                                                    |
| ---------------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| `limit_absorbed_micro` | INTEGER NOT NULL DEFAULT 0 | `>= 0`. Diferencia entre el cargo calculado y `maxChargeMicro`; sin movimiento de saldo. |

Invariante de una operación cobrada con límite: `charged_micro + absorbed_micro + limit_absorbed_micro` = cargo sin límite ni tope
de deuda (SC-004), y `charged_micro <= maxChargeMicro`.

El máximo de la petición no se guarda. Un rechazo por límite es una fila `rejected` con `error_code = 'CHARGE_LIMIT_EXCEEDED'`.

## Cadena de una clave (derivada, sin almacenar)

Filas del mismo `user_id` e `idempotency_key`, de la más reciente hacia atrás, mientras cada salto no supere la ventana, hasta la
primera con `hold_micro` (ejecución de pago). Su `charged_micro` es el cargo original.
