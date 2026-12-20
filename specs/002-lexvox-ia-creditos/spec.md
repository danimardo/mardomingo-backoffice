# Feature Specification: LexVox como app cliente de IA con créditos

**Feature Branch**: `002-lexvox-ia-creditos`
**Created**: 2026-12-19
**Status**: Draft
**Input**: Soporte de LexVox (app de escritorio que traduce libros, describe imágenes y crea podcasts) como segunda app cliente del backend, con su IA pasando por el proxy con créditos. Fuente de requisitos: `Z:\LexVox\docs\backend\requisitos-lexvox-backend-creditos.md` (B-01…B-15, deseables D-01 y D-05; resto fuera de alcance).

## Decisiones del propietario (2026-12-19)

1. **Voz con dos proveedores**, como LexVox hoy: uno con dos voces por petición (hasta 12 turnos y 2 500 caracteres) y otro con una voz (hasta 4 000 caracteres). El proveedor concreto de cada nivel lo decide el backend y no se revela.
2. **Saldo de bienvenida a 0 para todas las apps**: es un ajuste global de administración; no hay regalo en ninguna app.
3. **Precios publicados como tarifa derivada** del modelo y del margen, por entrada y por salida, con versión y redondeo al alza.
4. **Trabajo por fases**: 1) configuración sin código; 2) código del proxy de texto y visión; 3) voz.
5. Decisiones de 2026-12-20: rechazo de contenido como `PROVIDER_ERROR` con `retryable:false`; se publica `roundingMicro` (no hay cargo mínimo); el propietario elige los modelos de las 15 operaciones en el panel; `ai_requests_per_minute` ≥ 120 es un paso de despliegue.
6. Fuera de alcance salvo orden expresa: estimación en el servidor (D-06), muestras de voz estáticas (D-08), valor del crédito en euros (D-04), endpoint para reportar una operación fallida (Q-13), audio comprimido o binario (D-03) y la versión opaca por operación (D-02).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - LexVox usa texto y visión con créditos (Priority: P1)

Una persona de LexVox inicia sesión con su cuenta de Mardomingo (la misma que ya use para otra app, con un único saldo), elige un nivel de calidad y la app traduce, extrae glosario, describe imágenes, escribe guiones de podcast o maqueta, pagando con créditos. La app envía su propio mensaje de sistema y una clave de operación por tarea y nivel; el backend decide el modelo.

**Why this priority**: sin esto LexVox no puede salir con créditos; es el valor central y no depende de la voz.

**Independent Test**: con una cuenta con saldo, una petición de traducción de nivel equilibrado devuelve texto y un cobro mayor que cero; una petición de visión con una imagen JPEG devuelve su descripción; una clave de operación inexistente devuelve error de validación sobre el campo `operation`.

**Acceptance Scenarios**:

1. **Given** una cuenta con saldo y la app `lexvox` con sus 15 operaciones de chat, **When** la app pide `translate_balanced` con mensajes de sistema y de usuario, **Then** recibe texto, el importe cobrado (> 0), el saldo y el identificador de operación.
2. **Given** una operación de visión, **When** la app envía una imagen JPEG de hasta 2 MB, **Then** recibe la descripción.
3. **Given** una cuenta que ya existe para otra app, **When** inicia sesión desde `lexvox`, **Then** entra con el mismo saldo.
4. **Given** una cuenta recién creada, **When** consulta su saldo, **Then** es 0 en cualquier app (sin bolsa de bienvenida).

---

### User Story 2 - Reserva ajustada, errores accionables y límites publicados (Priority: P1)

LexVox lanza hasta 16 peticiones a la vez por trabajo. Para no recibir rechazos falsos por saldo, puede acotar la salida de cada petición; cuando hay un rechazo por saldo, sabe si es definitivo (pausar) o transitorio (esperar); distingue contenido rechazado de proveedor caído; y conoce de antemano los límites, los tiempos y los precios.

**Why this priority**: sin reserva proporcional una persona con saldo de sobra no puede empezar un trabajo grande; sin errores accionables, el trabajo se pausa sin motivo o reintenta en bucle.

**Independent Test**: con 5 créditos disponibles, 16 peticiones simultáneas de `translate_eco` con entrada típica (3 000 tokens) y salida acotada a 2 500 no devuelven saldo insuficiente mientras el cobro real acumulado quepa; un saldo agotado devuelve el motivo `balance`, uno reservado por otras peticiones devuelve `reserve`.

**Acceptance Scenarios**:

1. **Given** una petición con tope de salida opcional, **When** el backend calcula la reserva, **Then** usa la entrada real más ese tope (y, sin tope, el máximo de la operación); un tope superior al de la operación se rechaza con error de validación.
2. **Given** saldo insuficiente, **When** se rechaza la petición, **Then** el detalle incluye saldo total, reservado, deuda y el motivo (`balance`, `reserve` o `debt`).
3. **Given** que el proveedor rechaza el contenido por moderación, **When** responde, **Then** el error es `PROVIDER_ERROR` con `details.retryable: false` (no reintentable), sin cobro y sin nombrar al proveedor; un proveedor caído sigue siendo `PROVIDER_ERROR` reintentable.
4. **Given** una petición mayor que el límite, **When** se rechaza, **Then** el error 413 indica el máximo permitido (caracteres o MB).
5. **Given** respuestas 409 por petición en curso y 503, **When** se devuelven, **Then** llevan `Retry-After`.
6. **Given** una respuesta correcta de IA, **When** se entrega, **Then** incluye el consumo en tokens (o caracteres en voz) sin revelar el modelo.
7. **Given** la consulta anónima de estado, **When** la app la lee, **Then** recibe, por operación, el tiempo máximo, las capacidades y el coste máximo por petición, y, en conjunto, los límites (peticiones por minuto, concurrencia, caracteres, MB) y los precios con su versión.

---

### User Story 3 - Voz del podcast con créditos (Priority: P2)

LexVox convierte el guion de un podcast en audio: uno o dos hablantes por petición, con voces elegidas de un catálogo propio del backend, en un formato fijo de audio, con las mismas garantías de reserva, cobro, idempotencia y «si falla no se cobra».

**Why this priority**: la voz es una tarea de la v1 con créditos, pero depende de la historia 1 y 2 y exige nuevo código y proveedores; se entrega en la fase 3.

**Independent Test**: con el simulador de voz, una petición de `speech_balanced` con dos turnos y dos voces devuelve audio PCM 16 bits mono 24 kHz de duración plausible y un cobro; un audio vacío o silencioso devuelve error sin cobro; una voz retirada devuelve `VOICE_UNAVAILABLE`.

**Acceptance Scenarios**:

1. **Given** una operación de voz, **When** se envían turnos y voces válidos dentro de los límites publicados, **Then** se devuelve audio, duración, caracteres, importe cobrado y saldo.
2. **Given** más hablantes, turnos o caracteres de los que admite la operación, **When** se envía, **Then** se rechaza con detalle del límite sin cobro.
3. **Given** audio vacío o silencioso del proveedor, **When** se valida, **Then** se devuelve `PROVIDER_ERROR` sin cobro.
4. **Given** un identificador de voz retirado, **When** se pide, **Then** el error es `VOICE_UNAVAILABLE` (no un 400 genérico).
5. **Given** una clave de idempotencia repetida tras un corte, **When** el resultado no llegó a entregarse, **Then** se ejecuta de nuevo sin cobrar dos veces.

---

### User Story 4 - Privacidad y compatibilidad de contrato (Priority: P2)

El propietario promete a las personas que «no se guarda nada» de sus libros. El backend lo cumple en sus propios registros y solo enruta las operaciones de `lexvox` a proveedores sin retención ni entrenamiento. Además, el estado público de la app puede crecer sin romper a los clientes.

**Why this priority**: es una promesa legal y de producto; condiciona el lanzamiento, aunque no el desarrollo del resto.

**Independent Test**: una revisión documentada de cada punto de registro (proxy, observabilidad, copias) y de las condiciones de cada proveedor; una prueba de contrato del estado público con su versión de esquema.

**Acceptance Scenarios**:

1. **Given** cualquier petición de IA de `lexvox`, **When** se registra, **Then** no queda contenido (texto, imagen ni audio) en logs, métricas, copias ni panel; sí operación, instante, importe y tokens o caracteres.
2. **Given** un modelo o proveedor sin garantía de no retención ni no entrenamiento, **When** se configura para `lexvox`, **Then** se rechaza o se documenta como bloqueante.
3. **Given** el estado público, **When** se consulta, **Then** incluye una versión de esquema; los campos existentes no cambian de nombre ni de tipo, y solo se añaden campos opcionales.

---

### Edge Cases

- Cobro real mayor que la reserva: se genera deuda acotada por el máximo existente y el resto lo absorbe la administración; la spec exige que en las operaciones de LexVox no ocurra con la reserva ajustada (se verifica en pruebas).
- Proveedor que devuelve un formato de audio distinto del acordado: el backend lo convierte o falla sin cobrar.
- Cierre de la app a mitad de una petición: se cancela y no se cobra si el proveedor aún no respondió.
- Cuenta sin compras y saldo 0: recibe un rechazo por saldo con su motivo; el comportamiento del freno global frente al saldo se documenta (ver Supuestos).
- Fallo de un modelo de respaldo sin garantías de privacidad: no puede usarse para `lexvox`.
- Idioma de la voz no declarado por la voz: se publica por operación la lista de idiomas admitidos.

## Requirements _(mandatory)_

### Functional Requirements

**Fase 1 — configuración (sin código)**

- **LV-FR-01** (B-01): existe la app `lexvox` (sin orígenes permitidos, comprobación de versión desactivada al principio y versiones mínima y recomendada editables).
- **LV-FR-02** (B-02): existen 15 operaciones de chat libre, por tarea (traducir, glosario, visión, guion, maquetación) y nivel (económico, equilibrado, máxima), con la temperatura de cada tarea y entrada de imagen en las de visión.
- **LV-FR-03** (B-01, Q-01): el saldo de bienvenida está a 0 y no existe regalo en ninguna app; los textos que lo mencionan (portada, panel, ayudas, documentos) se revisan para que no lo prometan.
- **LV-FR-04** (B-08, B-09, B-11): `lexvox` tiene límites propios: ≥ 120 peticiones por minuto por cuenta, ≥ 100 000 caracteres por petición, ≥ 2 MB de imagen, y tiempos de 180 s (texto y visión) y 120 s (voz).

**Fase 2 — código de texto y visión**

- **LV-FR-05** (B-06): `POST /ai/chat` admite `maxOutputTokens` opcional; la reserva usa entrada real + ese valor; sin él, el máximo de la operación; un valor por encima del máximo de la operación se rechaza.
- **LV-FR-06** (B-07): `INSUFFICIENT_BALANCE` añade saldo total, reservado, deuda y `reason` (`balance` | `reserve` | `debt`).
- **LV-FR-07** (B-10): el rechazo de contenido por el proveedor se devuelve como `PROVIDER_ERROR` (502) con `details.retryable: false`, sin cobro y sin revelar proveedor ni modelo; un proveedor caído sigue siendo `PROVIDER_ERROR` reintentable (`retryable` ausente o `true`). _Decisión del propietario, 2026-12-20 (D-02 cerrada): no se usa un código nuevo para no cambiar el contrato de los clientes actuales; `CONTENT_REJECTED` queda registrado sin usar._
- **LV-FR-08** (B-11): `PAYLOAD_TOO_LARGE` incluye `details.maxChars` o `details.maxMb` según el caso.
- **LV-FR-09** (D-01): las respuestas de IA incluyen `usage` (tokens de entrada y salida; caracteres en voz).
- **LV-FR-10** (D-05): `409 REQUEST_IN_PROGRESS` y los `503` (`MAINTENANCE`, `SERVICE_LIMITED`, `APP_DISABLED`) llevan `Retry-After`; los `429` lo mantienen.
- **LV-FR-11** (B-04, B-05, B-08, B-09, B-11, B-14, B-15): `GET /app/status` publica, sin sesión, por operación: tiempo máximo, capacidades (entrada de imagen, tope de salida admitido) y coste máximo por petición; en conjunto: límites (peticiones por minuto, concurrencia, caracteres, MB, audio) y precios (por entrada y salida, con versión); más `schemaVersion`. Solo se añaden campos opcionales y los existentes no cambian.
- **LV-FR-12** (B-05): los precios publicados son una **tarifa derivada** del coste del modelo y del margen, por millón de tokens de entrada y de salida, redondeada al alza; el importe cobrado nunca supera el precio publicado aplicado al consumo real salvo el redondeo; la versión cambia cuando cambia cualquier precio.
- **LV-FR-13** (B-06.3, Q-05): con la reserva ajustada, el cobro real no supera la reserva en las operaciones de `lexvox`; se demuestra con pruebas.

**Fase 3 — voz**

- **LV-FR-14** (B-03): `POST /ai/speech` con operaciones `speech_eco`, `speech_balanced` y `speech_max`, uno o dos hablantes, turnos, voces y velocidad opcional; mismas reglas de reserva, cobro, idempotencia, formato de error y «si falla no se cobra» que el chat.
- **LV-FR-15** (B-03): el audio de salida es PCM 16 bits, mono, 24 kHz (el backend convierte si hace falta); se valida que no esté vacío ni silencioso antes de cobrar.
- **LV-FR-16** (B-04): cada operación de voz publica sus capacidades (hablantes, caracteres y turnos máximos por petición, velocidad, frecuencia de muestreo, idiomas) y su catálogo de voces con identificadores propios y estables; una voz retirada devuelve `VOICE_UNAVAILABLE`.
- **LV-FR-17** (B-03): dos proveedores de voz tras los niveles: uno con dos voces (hasta 12 turnos y 2 500 caracteres) y otro con una voz (hasta 4 000 caracteres), configurables por nivel, y ambos con simulador para pruebas.
- **LV-FR-18** (B-13): la instancia de pruebas incluye la app `lexvox` y sus 18 operaciones, simuladores de visión y de voz (audio PCM válido de duración plausible), cuentas con saldos controlables y forma de forzar cada error; el OpenAPI y los ejemplos de error se actualizan.

**Privacidad**

- **LV-FR-19** (B-12): ningún contenido de `/ai/*` se guarda ni se registra, ni en el proxy, la observabilidad, las copias o el panel; los proveedores y modelos de respaldo usados por `lexvox` no retienen datos ni entrenan, y se documenta la verificación de cada uno.

### Key Entities

- **App cliente `lexvox`**: segunda app registrada; comparte saldo y cuenta con las demás.
- **Operación**: unidad configurable (clave estable, tipo chat o voz, modelo y respaldo ocultos, temperatura, tope de salida, tiempo máximo, coste máximo, capacidades); 15 de chat y 3 de voz para `lexvox`.
- **Tarifa publicada**: precios por operación derivados de modelo y margen, con versión.
- **Voz**: elemento del catálogo de una operación de voz, con identificador propio estable, nombre y descripción.
- **Capacidades de voz**: límites por petición de una operación de voz.
- **Estado público de la app**: contenido anónimo con versión de esquema.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: una cuenta con saldo suficiente lanza un trabajo de traducción de 90 peticiones, con hasta 16 simultáneas, sin recibir rechazos falsos por saldo mientras el cobro acumulado quepa en el saldo.
- **SC-002**: en el 100 % de los rechazos por saldo, la app puede decidir entre pausar y esperar únicamente con la respuesta, sin consultas adicionales.
- **SC-003**: en el 100 % de los fallos del proveedor o del audio inválido, el saldo de la persona no cambia.
- **SC-004**: la persona ve su estimación antes de empezar y el cobro final no la supera por encima de la horquilla publicada más redondeo.
- **SC-005**: un podcast de unos 100 000 caracteres se completa con peticiones de voz que respetan los límites publicados, sin rechazos por tamaño.
- **SC-006**: ningún dato de contenido aparece en logs, métricas, copias ni panel tras una batería de peticiones de prueba de cada tipo.
- **SC-007**: la consulta anónima de estado se resuelve con los datos necesarios para planificar un trabajo sin iniciar sesión y sin romper a un cliente que ignore campos nuevos.
- **SC-008**: todas las pruebas existentes de `secretario` siguen en verde (compatibilidad de `/api/v1`).

## Assumptions

Los tres puntos que el propietario dejó a mi criterio se resuelven con el valor más conservador y quedan aquí registrados:

1. **Orden de comprobaciones y freno global (D-07, Q-11)**: se mantiene el orden actual. El freno global no se desactiva para `lexvox`. Se reevalúa en el plan si una cuenta con saldo 0 recibe un mensaje que confunde; la mejora (que el saldo insuficiente se informe antes que el freno) es un cambio de contrato que se propone como decisión aparte.
2. **Versionado del estado público (B-15)**: se añade `schemaVersion` (entero) y solo se publican campos opcionales nuevos sobre el contrato existente; no se crea un objeto `extensions` ni cabeceras de versión. LexVox aún no está publicado, así que no hay instalaciones que rompan.
3. **Concurrencia (B-08)**: se publica el valor real configurado (o «sin límite») en lugar de crear un nuevo límite de peticiones en vuelo.

Otros supuestos:

- La verificación de privacidad de Gemini y OpenAI de pago, los tiempos del proxy de Coolify y la retención de logs y copias **no están verificados** hoy; se tratan como tareas de verificación con resultado documentado, y bloquean el lanzamiento si no se cumplen.
- Q-07 (responsable y encargado del tratamiento) y Q-08 (dirección y fecha de apertura) son del propietario y no bloquean el desarrollo.
- Los 18 nombres de operación son los propuestos por LexVox; deben ser estables una vez publicados.
- `glossary_*` y `layout_*` se crean como operaciones propias (15 en total), no como alias, para poder ajustar su modelo por separado; si el número de operaciones por app resulta un problema, se revisa en el plan.
- Saldo único por persona compartido entre apps y sesión ligada a la app, como hoy.
- Las nuevas respuestas solo añaden campos opcionales a `/api/v1`; nada existente cambia de forma.
