# Evaluación: lo absorbido por superar `max_debt` queda sin causa y el cobro falla

**Detectado**: 2026-12-23, por lectura, al especificar la 008. **Severidad**: alta (dinero). **Requisito**: BE-FR-17.

## Causa

`billAndClose` (`src/lib/server/features/ai/service.ts`) copiaba `charge.absorbedMicro` en `absorbed_micro` sin asignar
`absorbed_reason`. La restricción `ai_operations_absorbed_reason_matches_amount` exige causa cuando hay importe absorbido, así que
la transacción del cobro fallaba entera.

## Efecto

Cuando el coste real superaba el saldo más `max_debt`: se revertía el cobro (también la deuda), se liberaba la reserva, la operación
quedaba `provider_error` / `INTERNAL_ERROR` sin coste registrado, el cliente recibía `500` y el coste del proveedor lo pagaba el
propietario sin constancia. La causa `debt_cap` nunca llegaba a las estadísticas. Afecta a chat, transcripción, imagen y voz.

## Remedio

Asignar `debt_cap` cuando `credits` devuelve un importe absorbido mayor que 0. Sin migración: la causa ya está en el enumerado.
