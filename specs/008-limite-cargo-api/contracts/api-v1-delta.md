# Delta del contrato `/api/v1` (008)

Aditivo. Todos los importes, enteros en microcréditos.

| Dónde                                                                                    | Campo                       | Regla                                                                                              |
| ---------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------- |
| Petición de `/ai/chat`, `/ai/image`, `/ai/speech` (JSON) y `/ai/transcribe` (formulario) | `maxChargeMicro`            | Opcional, entero ≥ 1. Otro valor: `400 VALIDATION_ERROR`, `details.field = "maxChargeMicro"`.      |
| Error nuevo                                                                              | `413 CHARGE_LIMIT_EXCEEDED` | `details.estimatedMicro`, `details.maxChargeMicro`. Sin llamar al proveedor, sin reserva ni cargo. |
| `409 DUPLICATE_REQUEST`                                                                  | `details.chargedMicro`      | Cargo original de la clave.                                                                        |
| `200` de una repetición gratuita                                                         | `originalChargedMicro`      | Junto a `chargedMicro: 0`. Ausente en las demás respuestas.                                        |
| `GET /app/status`                                                                        | `supportsMaxChargeMicro`    | `true`. Ausente en un servidor anterior.                                                           |

Servidor anterior: chat, imagen y voz responden `400 VALIDATION_ERROR` (`details.field = "body"`) si reciben el campo;
transcripción lo ignora y cobra sin límite. La app consulta el indicador antes de enviarlo.
