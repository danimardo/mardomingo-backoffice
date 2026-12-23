# Feature Specification: Cargo conocido y límite de cargo por petición en la API de IA

**Feature Branch**: `008-limite-cargo-api`

**Created**: 2026-12-23

**Status**: Implementada en la rama (decisiones cerradas)

**Input**: Petición del programador de la app LexVox, con decisiones del propietario del 2026-12-23: informar de lo ya cobrado cuando se repite una operación y permitir que la app fije un máximo de cargo por petición. Todo aditivo: la app Secretario no cambia.

**Requisitos de `Historias.md` afectados**: BE-FR-17, 19, 21, 54, 62, 71, 72, 81 (CA1, CA2) y 94 (CA1). Requiere enmendar `Historias.md` (requisitos nuevos, numeración a asignar en el plan) y el contrato de la API.

## Decisiones del propietario (2026-12-23)

1. El rechazo por petición duplicada (`409 DUPLICATE_REQUEST`) añade `details.chargedMicro` con lo cobrado.
2. Al repetir una operación cobrada pero no entregada, la respuesta (con `chargedMicro: 0`) añade el importe del cargo original (`originalChargedMicro`). Ambos datos informan **siempre** del cargo original, también cuando la última operación con esa clave es una repetición con cobro 0.
3. La app puede fijar un máximo de cargo por petición (`maxChargeMicro`). Si la estimación por lo alto lo supera, se rechaza sin llamar al proveedor. Si aun así el coste real lo supera, se cobra como máximo ese valor y el propietario asume la diferencia, que queda registrada.
4. Todo es aditivo: una app que no envíe nada nuevo se comporta igual que hoy.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - La app sabe cuánto se cobró por una acción repetida (Priority: P1)

El usuario pulsa una acción, la conexión falla y la app la repite con la misma clave de idempotencia. La app necesita decirle cuánto le ha costado esa acción, aunque la repetición no cobre nada.

**Why this priority**: sin este dato la app muestra «0» o nada, y el usuario ve un saldo menor sin explicación. No cambia ningún cobro y es independiente del resto.

**Independent Test**: provocar una operación entregada y otra no entregada, repetirlas con la misma clave y comparar el importe informado con el movimiento del saldo.

**Acceptance Scenarios**:

1. **Given** una operación entregada que cobró 776480, **When** la app la repite con la misma clave dentro de la ventana, **Then** recibe `409 DUPLICATE_REQUEST` con `details.operationId` (como hoy) y `details.chargedMicro: 776480`, sin cobro nuevo ni llamada al proveedor.
2. **Given** una operación cobrada pero no entregada, **When** la app la repite, **Then** recibe la respuesta correcta con `chargedMicro: 0` y `originalChargedMicro` igual a lo cobrado la primera vez.
3. **Given** una operación cobrada no entregada y después una repetición gratuita ya entregada, **When** la app repite otra vez, **Then** recibe `409` con `details.chargedMicro` igual al cargo original, no 0.
4. **Given** una operación cobrada no entregada y una repetición gratuita que tampoco se entrega, **When** la app repite de nuevo, **Then** la respuesta sigue siendo gratuita y `originalChargedMicro` sigue siendo el cargo original.
5. **Given** una petición normal (sin repetición), **When** se completa, **Then** la respuesta no incluye `originalChargedMicro`.

### User Story 2 - La app limita lo que puede costar una petición (Priority: P2)

La app envía el máximo que el usuario acepta pagar por una petición. Si no cabe, se rechaza antes de gastar nada; si cabe, el usuario nunca paga más de ese importe.

**Why this priority**: es la garantía que la app necesita para mostrar un precio máximo antes de lanzar trabajos largos. La tarifa publicada (BE-FR-94) es solo una cota de estimación.

**Independent Test**: con proveedor simulado, enviar límites por debajo y por encima de la estimación, y forzar un coste real superior al límite.

**Acceptance Scenarios**:

1. **Given** una estimación de 50 créditos, **When** la app envía un máximo de 40, **Then** la petición se rechaza con `CHARGE_LIMIT_EXCEEDED`, con la estimación y el máximo, sin llamar al proveedor, sin reserva y sin cargo.
2. **Given** una estimación de 50 y un máximo de 55, **When** el coste real equivale a 58,236, **Then** se cobran 55, `chargedMicro` es 55 créditos y los 3,236 restantes se registran como absorbidos por el límite de la petición.
3. **Given** un máximo superior al coste real, **When** la operación termina, **Then** se cobra el coste real, como hoy.
4. **Given** una petición sin máximo, **When** se procesa, **Then** el resultado, el cargo y la respuesta son los de hoy.
5. **Given** un saldo que no cubre la reserva, **When** la app envía un máximo que sí cubre la estimación, **Then** recibe `INSUFFICIENT_BALANCE`, como hoy: el máximo no sustituye al saldo.

### User Story 3 - La app sabe si el servidor admite el límite (Priority: P2)

**Why this priority**: un servidor anterior no aplica el límite y en la transcripción lo ignoraría sin avisar.

**Independent Test**: consultar el estado público de la app y comprobar el indicador.

**Acceptance Scenarios**:

1. **Given** un servidor con esta funcionalidad, **When** la app consulta `GET /app/status`, **Then** encuentra el indicador de que admite el máximo de cargo por petición.
2. **Given** un servidor sin el indicador, **When** la app quiere limitar el cargo, **Then** sabe que no debe enviar el campo ni prometer un máximo al usuario.

### User Story 4 - El propietario ve cuánto asume por los límites (Priority: P3)

**Why this priority**: la diferencia la paga el propietario; necesita verla para ajustar estimaciones y márgenes.

**Independent Test**: generar una operación recortada y revisar las estadísticas de administración.

**Acceptance Scenarios**:

1. **Given** operaciones recortadas en el periodo, **When** el administrador abre las estadísticas, **Then** ve el total absorbido por límite de petición separado del absorbido por deuda y por repeticiones.

### Edge Cases

- **Máximo 0, negativo, decimal o no numérico**: `400 VALIDATION_ERROR` con el nombre del campo. No significa «sin límite» ni «gratis».
- **Máximo superior al coste máximo de la operación**: se acepta y no cambia nada; el de la operación sigue mandando.
- **La estimación supera los dos máximos**: responde primero `OPERATION_TOO_EXPENSIVE` (como hoy).
- **Operación sin estimación ajustada** (imagen sin coste estimado, transcripción con respaldo sin precio): la estimación es el coste máximo de la operación, así que un límite inferior a este rechaza siempre. La app lo ve en los detalles del rechazo.
- **Transcripción con respaldo**: la estimación toma el proveedor más caro, así que un límite ajustado al proveedor principal puede rechazarse.
- **Voz**: el coste se conoce de antemano, así que normalmente no hay nada que absorber; si cambiara el tipo de cambio entre la estimación y el cobro, el límite se respeta igual.
- **Coste real desconocido**: se cobra la reserva, que nunca supera el máximo.
- **Repetición con un máximo distinto** (menor, mayor o ausente): si la anterior está en curso o entregada, se responde `409` como hoy y el máximo no se evalúa. Si es una repetición gratuita de una no entregada, no se rechaza por límite, porque no cobra nada. Si la anterior falló o se canceló, es una ejecución nueva y vale el máximo de esta petición.
- **Rechazo por límite y clave de idempotencia**: la misma clave puede repetirse con un máximo mayor y se ejecuta con normalidad.
- **Recorte y deuda máxima a la vez**: primero se recorta al máximo y después se aplica `max_debt` sobre el importe recortado. Cada parte absorbida se registra con su causa.
- **Operación original anterior a la ventana de idempotencia** (cadena de repeticiones): se sigue informando su cargo.
- **Cargo original 0** (todo absorbido): se informa 0.
- **Desconexión en una petición con máximo**: rigen BE-FR-37 y 81; lo cobrado, ya recortado, es el cargo original.

## Requirements _(mandatory)_

### Functional Requirements

**Cargo conocido**

- **LC-FR-01**: `409 DUPLICATE_REQUEST` DEBE incluir `details.chargedMicro`, además de `details.operationId`.
- **LC-FR-02**: la respuesta correcta de una repetición gratuita de una operación no entregada DEBE incluir `chargedMicro: 0` y `originalChargedMicro`. Las demás respuestas no incluyen `originalChargedMicro`.
- **LC-FR-03**: ambos importes DEBEN ser lo efectivamente cobrado al usuario en la ejecución de pago que originó la cadena de esa clave (saldo más deuda, sin lo absorbido), nunca el 0 de una repetición.
- **LC-FR-04**: informar de estos importes NO cambia cuándo se cobra, cuándo se llama al proveedor ni qué clave se considera duplicada.

**Límite por petición**

- **LC-FR-05**: `/ai/chat`, `/ai/transcribe`, `/ai/image` y `/ai/speech` DEBEN aceptar un campo opcional `maxChargeMicro`, entero positivo en microcréditos, dentro del cuerpo de la petición (o como campo del formulario en la transcripción). Un valor no válido es `400 VALIDATION_ERROR`.
- **LC-FR-06**: si el cargo estimado por lo alto (el mismo que se usa para reservar) supera `maxChargeMicro`, el sistema DEBE rechazar con `413 CHARGE_LIMIT_EXCEEDED` y `details.estimatedMicro` y `details.maxChargeMicro`, sin llamar al proveedor, sin reserva, sin cargo, y registrar la operación rechazada como los demás rechazos por coste.
- **LC-FR-07**: el cargo de una petición con `maxChargeMicro` NUNCA lo supera, incluida la parte que pasa a deuda. `chargedMicro` informa lo cobrado tras el recorte.
- **LC-FR-08**: la diferencia entre el cargo calculado y el máximo DEBE registrarse como importe absorbido con una causa propia («límite de la petición»), sin movimiento en el saldo del usuario. El coste real del proveedor se guarda completo.
- **LC-FR-09**: la reserva, el saldo mínimo, la deuda, el tope diario y el coste máximo de la operación (BE-FR-17, 71, 72) no cambian; el máximo de la petición es una condición añadida.
- **LC-FR-10**: un rechazo por límite NO DEBE hacer que un reintento posterior con la misma clave cobre algo que sin él no se habría cobrado.

**Descubrimiento y compatibilidad**

- **LC-FR-11**: `GET /app/status` DEBE publicar un indicador opcional de que el servidor admite `maxChargeMicro`. `schemaVersion` no cambia.
- **LC-FR-12**: una petición sin `maxChargeMicro` DEBE producir el mismo cargo, los mismos errores y la misma respuesta que hoy, salvo los campos informativos de LC-FR-01 y 02.
- **LC-FR-13**: el contrato de la API, su documento OpenAPI, los ejemplos de error y el entorno de pruebas de LexVox (BE-FR-96) DEBEN recoger los campos, el código nuevo y el comportamiento ante un servidor anterior.

**Administración y registro**

- **LC-FR-14**: las estadísticas (BE-FR-54) DEBEN mostrar lo absorbido por límite de petición separado de lo absorbido por deuda y por repeticiones, también cuando una misma operación tiene dos causas. Ingresos y márgenes usan lo cobrado tras el recorte.
- **LC-FR-15**: cada recorte y cada rechazo por límite DEBEN quedar en el registro de eventos, sin contenido de la petición.

**Reintentos** (decidido por el propietario, 2026-12-23)

- **LC-FR-16**: mientras no haya una entrega y dure la ventana de idempotencia, cualquier reintento con la misma clave de una operación cobrada y no entregada DEBE ser gratuito, aunque una repetición gratuita anterior falle, se cancele o se rechace. El coste lo asume el propietario y queda registrado. Criterio: tras cobro sin entrega y una o varias repeticiones fallidas, el siguiente reintento cobra 0 e informa del cargo original; tras una entrega, responde duplicada; vencida la ventana, se cobra como petición nueva.

### Key Entities

- **Operación de IA**: registro sin contenido de cada petición. Aporta el cargo, el importe absorbido y su causa, y la clave de idempotencia. Necesita poder distinguir la causa «límite de la petición».
- **Cadena de una clave**: la ejecución de pago y sus repeticiones gratuitas del mismo usuario; de la primera sale el cargo original.
- **Máximo de cargo de la petición**: valor de una sola petición; no es un ajuste de la cuenta ni de la app.

## Success Criteria _(mandatory)_

- **SC-001**: en el 100 % de las repeticiones (duplicadas o gratuitas), el importe informado coincide con lo descontado al usuario por esa acción.
- **SC-002**: ninguna petición con máximo descuenta al usuario más que ese máximo, incluidos los casos con deuda y coste real superior a la estimación.
- **SC-003**: el 100 % de los rechazos por límite ocurren sin coste de proveedor.
- **SC-004**: la suma de lo cobrado y lo absorbido de cada operación es igual al cargo que le habría correspondido sin límite ni tope de deuda.
- **SC-005**: las pruebas existentes de Secretario siguen pasando sin cambiar sus expectativas de cargo ni de error.

## Assumptions

Supuestos tomados sin confirmación del propietario:

- El máximo se aplica a los cuatro endpoints de `/ai/*`.
- Ausente significa «sin límite»; 0 se rechaza.
- El campo va en el cuerpo y no en una cabecera: un servidor anterior ignoraría una cabecera en silencio.
- El código nuevo es `CHARGE_LIMIT_EXCEEDED` (413), distinto de `OPERATION_TOO_EXPENSIVE`, para que la app distinga su propio límite del límite de la operación.
- Los nombres `maxChargeMicro` y `originalChargedMicro` se toman de los ejemplos de la petición.
- El máximo no reduce la estimación ni la salida pedida al proveedor: no recorta respuestas. Para eso está `maxOutputTokens`.
- El máximo no se publica ni se guarda como preferencia; la app lo envía en cada petición.
- No hace falta un mínimo para el campo ni un tope a lo que asume el propietario: solo se ejecuta si la estimación cabe, así que solo absorbe lo que exceda de ella.
- Se mantiene la regla actual de que la clave identifica la acción, aunque cambien la operación, el cuerpo o el máximo.
- «Cargo original» es el de la ejecución de pago que abrió la cadena de repeticiones gratuitas (LC-FR-16).

## Compatibilidad con servidores anteriores

Comprobado leyendo el código actual, sin ejecutarlo:

- **Chat, imagen y voz**: el esquema es estricto; `maxChargeMicro` produce `400 VALIDATION_ERROR` con `details.field: "body"` (no nombra el campo), antes de llamar al proveedor.
- **Transcripción**: el servidor solo lee `operation` y `file` del formulario y **descarta en silencio** cualquier otro campo: la operación se ejecuta y se cobra sin límite.
- Por eso la app debe consultar el indicador de LC-FR-11 antes de enviar el campo.
- Los campos nuevos de las respuestas son opcionales para el cliente.

## Dependencias y riesgos

- **Defecto previo que bloquea LC-FR-14** (detectado por lectura; reproducido y corregido el 2026-12-23, `.specify/bugs/absorbido-por-deuda-sin-causa/`): el servicio de IA no asigna causa a lo absorbido por superar `max_debt`, y el registro de operaciones exige una causa cuando hay importe absorbido. Previsiblemente el cobro falla en lugar de registrar la pérdida (BE-FR-17), y la causa de deuda no llega nunca a las estadísticas. Debe reproducirse y corregirse antes de reutilizar ese mecanismo.
- La estimación de chat se basa en caracteres por token; el coste real puede superarla, y con límites ajustados el propietario asumirá más diferencias.
- Afecta a dinero: tests del dominio antes de implementar (cargo recortado, deuda, cadena de repeticiones).

## Fuera de alcance

- Estimación previa sin ejecutar la operación.
- Límites de gasto por día, cuenta o app fijados por el usuario.
- Cambios en la app Secretario o en la tarifa publicada.
