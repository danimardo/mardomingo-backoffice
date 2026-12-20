# Verificación de privacidad del tratamiento de IA (LexVox)

Spec 002, LV-FR-09 y siguientes (US4). Cada punto lleva su evidencia y un resultado: **cumple**, **no cumple** o **no verificado**.
Un «no cumple» o «no verificado» bloquea el lanzamiento de LexVox hasta resolverse. Este documento no responde las preguntas del
propietario (sección 3).

## 1. Puntos de verificación

| Punto                                                                                          | Evidencia                                                                                                                   | Resultado                                                                      |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| El contenido de las peticiones (texto e imagen) no se guarda en tablas ni en logs del servidor | `src/lib/server/features/ai/privacy.int.test.ts`: texto e imagen tras completada, fallida, moderada, cancelada y con imagen | **cumple** (prueba automática; no cubre el proxy ni el almacenamiento externo) |
| Cada petición a OpenRouter lleva `data_collection: "deny"`                                     | `src/lib/server/adapters/openrouter/openrouter.ts` (cuerpo de la petición); el adaptador no tiene otra vía                  | **cumple** en el código; lo que hace OpenRouter con ello **no verificado**     |
| Los errores del proveedor se registran sin su mensaje                                          | `privacy.int.test.ts`                                                                                                       | **cumple**                                                                     |
| Registros del proxy de Coolify/Traefik: qué se guarda y cuánto (cuerpos, IP)                   | Requiere acceso al servidor                                                                                                 | **no verificado**                                                              |
| OpenObserve: campos que recibe y retención                                                     | Requiere acceso al servicio                                                                                                 | **no verificado**                                                              |
| Litestream: qué se copia y cuánto se conserva                                                  | `docs/operaciones/restauracion.md` describe el procedimiento, no la retención real                                          | **no verificado**                                                              |
| Modelos de respaldo de las operaciones de `lexvox`                                             | Se fijan al crear las operaciones (`lexvox-configuracion.md` §4); no hay aún operaciones reales                             | **no verificado**                                                              |
| Condiciones de pago de Gemini y OpenAI (no entrenamiento, retención)                           | Documentos del proveedor, que no se han consultado                                                                          | **no verificado**                                                              |

## 2. Cómo resolver cada «no verificado»

1. Proxy, OpenObserve, Litestream: el propietario o quien administre el servidor revisa la configuración y anota aquí fecha, valor y
   quién lo comprobó.
2. Proveedores: leer las condiciones vigentes de la API de pago de cada uno y citar la cláusula; si no garantizan no entrenar con los
   datos, sacar ese modelo de las operaciones (principal y respaldo).

## 3. Preguntas del propietario pendientes (sin responder)

- **Q-07 (decidido como punto de partida el 2026-12-20)**: el propietario de Mardomingo es el **responsable** del tratamiento y el backend actúa
  como tal; los proveedores de IA (OpenRouter, Google) son **encargados**, con sus acuerdos de tratamiento de datos. **Pendiente de revisión por un
  abogado**: no se ha redactado ningún texto legal ni se ha verificado que las condiciones de cada proveedor cubran el encargo.
- **Q-08 (decidido el 2026-12-20)**: dirección `backend.mardomingo.com` (ADR 0010) y **fecha de apertura el 2026-12-29**. Los documentos legales y LexVox deben usarlas.
  Hasta esa fecha, producción sigue cerrada (ADR 0011).
- **Q-09 (sin responder)**: retención de la IP de `/app/status` y `/ai/*` y quién accede. Sin valor propuesto ni verificado; **bloquea decir «sin rastro» en «Acerca de → Privacidad» de LexVox**.
