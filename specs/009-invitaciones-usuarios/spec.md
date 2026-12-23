# Feature Specification: Invitaciones de usuarios con saldo de regalo

**Feature Branch**: `009-invitaciones-usuarios`

**Created**: 2026-12-23

**Status**: Draft

**Input**: Petición del propietario: hoy no hay forma de añadir usuarios. Quiere darlos de alta escribiendo su correo y regalarles saldo.

**Requisitos relacionados** (`Historias.md`): BE-FR-01, 02, 05, 07, 08, 11–16, 18, 45, 49, 50, 54, 55, 58, 60, 63, 64, 68, 69, 70 y 83. Los identificadores `BE-FR` propios de esta funcionalidad se asignan al integrarla (ver «Enmiendas a documentos»).

## Decisiones del propietario (2026-12-23)

1. **Invitación por correo**: la persona pone su propia contraseña y acepta los documentos; su correo queda verificado. El administrador nunca conoce la contraseña.
2. El **saldo de regalo se abona al aceptar**. Si no acepta, no se regala nada.
3. La **caducidad del saldo** se elige en cada invitación: se propone 90 días desde la aceptación y se puede cambiar o dejar sin caducidad.
4. Hay una **lista de invitaciones pendientes** con **reenviar** y **anular**; el correo admite un **mensaje personal** y la **elección de idioma** cuando exista la funcionalidad de idiomas (spec 007). Hasta entonces, español.
5. El enlace vale **7 días** y **un solo uso**. Si el correo ya tiene cuenta, no se crea otra: se avisa y se puede regalar saldo desde su ficha.
6. El saldo regalado **no genera factura ni cuenta como ingreso**. Queda auditado quién invitó, a quién y cuánto.
7. **Solo el administrador** invita, **de una en una**.
8. El correo de las invitaciones **caducadas o anuladas se borra a los 30 días**, sin conservar huella.
9. Al invitar se elige **«sin tope diario»** (desmarcado por defecto); el freno global se aplica siempre.
10. El regalo se cobra **solo desde el enlace de invitación**, donde la persona fija una contraseña nueva y se cierran las demás sesiones, también si antes se había registrado por su cuenta.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Invitar a una persona y regalarle saldo (Priority: P1)

El administrador, en la sección de usuarios, elige «Invitar usuario», escribe el correo, el saldo de regalo, la caducidad, un mensaje opcional y el motivo, y envía. La persona recibe un correo con un enlace a la web.

**Why this priority**: es lo que hoy no se puede hacer y el origen de la petición.

**Independent Test**: invitar a una dirección sin cuenta y comprobar que sale un correo con el enlace, que la invitación figura como pendiente, que queda auditada y que no existe todavía ninguna cuenta ni saldo.

**Acceptance Scenarios**:

1. **Given** un correo sin cuenta, **When** el administrador envía la invitación, **Then** se envía el correo, la invitación queda «pendiente» con su fecha de caducidad y no se crea cuenta, saldo ni movimiento.
2. **Given** el formulario de invitación, **When** se abre, **Then** la caducidad del saldo propone 90 días y ofrece cambiar el número de días o «sin caducidad».
3. **Given** un correo que ya tiene cuenta, **When** intenta invitarlo, **Then** no se crea ni se envía nada, se le avisa y se le ofrece un enlace a la ficha de esa cuenta para ajustar su saldo.
4. **Given** un correo con una invitación pendiente, **When** intenta invitarlo de nuevo, **Then** no se crea otra y se le ofrece reenviar o anular la existente.
5. **Given** un importe no válido, una caducidad fuera de rango, un correo mal escrito o un motivo vacío, **When** envía, **Then** se rechaza con el error junto al campo, se conserva lo escrito y no se envía nada.
6. **Given** el formulario enviado dos veces seguidas (doble clic o recarga), **When** se procesa, **Then** hay una sola invitación y un solo correo.

---

### User Story 2 - Aceptar la invitación (Priority: P1)

La persona abre el enlace, ve a qué se le invita y con qué correo, escribe su contraseña dos veces, acepta los documentos legales, declara la edad mínima y crea la cuenta. Entra directamente con el saldo de regalo disponible.

**Why this priority**: sin esta parte la invitación no sirve; junto con la historia 1 forma el producto mínimo.

**Independent Test**: con un enlace válido, completar el formulario y comprobar que la cuenta existe y está verificada, que tiene las aceptaciones registradas, que el saldo coincide con el de la invitación y que el enlace ya no sirve.

**Acceptance Scenarios**:

1. **Given** un enlace válido, **When** la persona lo abre, **Then** ve su correo (no editable), el saldo que recibirá y su caducidad, y el formulario; abrirlo no consume el enlace ni crea nada.
2. **Given** el formulario completo y correcto, **When** lo envía, **Then** se crea la cuenta verificada, se registran las aceptaciones y la declaración de edad, se abona el saldo una sola vez, la invitación pasa a «aceptada» y la persona queda dentro de su panel.
3. **Given** contraseñas distintas o fuera de 8 a 128 caracteres, o documentos o edad sin marcar, **When** envía, **Then** se rechaza, no se crea nada, el enlace sigue valiendo y las contraseñas no vuelven al formulario.
4. **Given** que se ha publicado una versión nueva de un documento mientras tenía la página abierta, **When** envía, **Then** se le pide revisar la versión vigente y no se crea nada.
5. **Given** un enlace usado, caducado, anulado, sustituido por un reenvío o inventado, **When** lo abre, **Then** ve el mismo aviso de «enlace no válido» con el correo de soporte, sin ningún dato de la invitación.
6. **Given** dos envíos simultáneos del mismo enlace, **When** se procesan, **Then** se crea una sola cuenta y se abona el saldo una sola vez.
7. **Given** un navegador sin JavaScript, **When** completa el flujo, **Then** puede aceptar igual que con él.

---

### User Story 3 - Seguir, reenviar y anular invitaciones (Priority: P2)

El administrador ve las invitaciones con su correo, saldo, fecha, caducidad del enlace, estado y último envío, y puede reenviar o anular las que no se han aceptado.

**Why this priority**: resuelve correos perdidos y errores al escribir; el producto mínimo funciona sin ella.

**Independent Test**: con invitaciones en distintos estados, reenviar una y anular otra, y comprobar qué enlaces funcionan después.

**Acceptance Scenarios**:

1. **Given** una invitación pendiente, **When** la reenvía, **Then** sale un correo con un enlace nuevo válido 7 días y el anterior deja de funcionar.
2. **Given** una invitación caducada cuyos datos aún no se han borrado, **When** la reenvía, **Then** vuelve a «pendiente» con un enlace nuevo de 7 días.
3. **Given** una invitación pendiente, **When** la anula indicando el motivo, **Then** el enlace deja de funcionar, pasa a «anulada» y no se abona nada.
4. **Given** una invitación que la persona acaba de aceptar, **When** el administrador intenta anularla o reenviarla desde una pantalla antigua, **Then** se le indica que ya fue aceptada y no cambia nada.
5. **Given** un fallo del proveedor de correo, **When** se crea o reenvía, **Then** la invitación se conserva marcada como «envío fallido», se avisa al administrador y puede reintentar.

---

### User Story 4 - Saber qué se ha regalado y cuidar los datos (Priority: P3)

El propietario consulta en la auditoría quién invitó, a quién y cuánto; el saldo regalado no aparece como ingreso; y los datos de quien no aceptó desaparecen solos.

**Why this priority**: control del dinero y cumplimiento; el registro se escribe desde la historia 1, aquí se comprueba su consulta y la retención.

**Independent Test**: aceptar una invitación, anular otra, revisar auditoría, estadísticas y facturas, y avanzar el reloj 30 días.

**Acceptance Scenarios**:

1. **Given** una invitación aceptada, **When** se revisan facturas e ingresos, **Then** el saldo regalado no tiene factura, pago ni ingreso.
2. **Given** acciones de invitar, reenviar y anular, **When** se consulta la auditoría, **Then** cada una tiene administrador, fecha, identificador de la invitación e importe, sin el correo ni el mensaje.
3. **Given** una invitación caducada o anulada hace 30 días, **When** se ejecuta la tarea diaria, **Then** su correo, su mensaje personal y su enlace se borran y ya no se puede reenviar.
4. **Given** una persona invitada que no ha aceptado y pide que borren sus datos, **When** el administrador usa «borrar datos» en la invitación, **Then** se anula y se borran en el momento.

### Edge Cases

- **Registro normal con el mismo correo mientras hay invitación**: la web responde como siempre, sin revelar la invitación. Si la cuenta queda sin verificar y la persona abre después el enlace, la aceptación (que demuestra el control del correo) sustituye esa cuenta sin verificar por la nueva, con la contraseña que acaba de poner; la antigua no tenía saldo ni datos. Verificar el correo de esa cuenta no abona el regalo; si la persona abre después el enlace, se aplica a su cuenta (IN-FR-030).
- **Mayúsculas y alias**: la dirección se compara sin distinguir mayúsculas. Si otra cuenta comparte la forma normalizada (puntos o `+etiqueta`), se avisa al administrador antes de enviar, pero puede invitar.
- **Cuenta bloqueada o borrada**: una bloqueada cuenta como cuenta existente. Un correo de una cuenta borrada está libre y se puede invitar.
- **Sesión abierta**: si quien abre el enlace tiene sesión iniciada en otra cuenta, se le pide cerrarla; la invitación no toca esa cuenta.
- **Analizadores de correo** que visitan los enlaces no consumen la invitación.
- **Importe 0**: invitación sin regalo; no se crea bolsa ni movimiento y el correo no habla de saldo.
- **Registro cerrado o mantenimiento**: hoy no existe cierre del registro. El mantenimiento solo afecta a IA y sincronización, así que no impide invitar ni aceptar. Si en el futuro se cierra el registro público, las invitaciones seguirán funcionando.
- **Parámetros que cambian**: cambiar la edad mínima o los documentos afecta a las invitaciones pendientes (valen los vigentes al aceptar); el saldo y su caducidad quedan como se fijaron al invitar.
- **App de escritorio antes de aceptar**: el inicio de sesión desde Secretario (o cualquier app) responde como para una cuenta inexistente. No se puede invitar ni aceptar desde una app.
- **Recuperar contraseña antes de aceptar**: respuesta neutra de siempre; no se envía nada.

## Requirements _(mandatory)_

### Functional Requirements

**Invitar**

- **IN-FR-001**: Solo el administrador PUEDE crear, ver, reenviar, anular y borrar invitaciones, desde la sección de usuarios de la administración; la comprobación se hace en el servidor.
- **IN-FR-002**: Cada invitación DEBE recoger: correo (obligatorio), saldo de regalo en créditos enteros (0 a 100.000), caducidad del saldo (1 a 365 días desde la aceptación, 90 propuestos, o sin caducidad), mensaje personal (opcional, hasta 500 caracteres) y motivo (obligatorio, 1 a 500 caracteres).
- **IN-FR-003**: Antes de enviar, el administrador DEBE ver el importe con su equivalencia en euros.
- **IN-FR-004**: NO se DEBE crear invitación para un correo con cuenta verificada (tampoco bloqueada). Una cuenta sin verificar no impide invitar.
- **IN-FR-005**: Solo PUEDE haber una invitación pendiente por dirección, y un envío repetido del formulario no crea otra.
- **IN-FR-006**: Se invita de una en una; no hay carga masiva ni invitaciones hechas por usuarios.
- **IN-FR-007**: Se admiten direcciones de dominios desechables, con aviso al administrador.
- **IN-FR-008**: Las invitaciones enviadas no se editan: para cambiar importe, caducidad o mensaje se anula y se crea otra.

**Correo**

- **IN-FR-009**: El correo DEBE identificar a Cuenta Mardomingo, explicar que ha sido invitado, mostrar el regalo y su caducidad, el mensaje personal diferenciado como texto del remitente, el enlace, su validez de 7 días, el enlace a la política de privacidad y el correo de soporte; en texto y en HTML.
- **IN-FR-010**: El mensaje personal DEBE tratarse como texto plano: nunca se interpreta como formato ni puede alterar el asunto, los destinatarios, las cabeceras ni el enlace.
- **IN-FR-011**: Hasta que exista la spec 007, el correo y la página de aceptación van en español y no se muestra selector. Con la spec 007, el administrador elige el idioma entre los admitidos (español propuesto), la cuenta nace con ese idioma y la página de aceptación sigue las reglas de idioma de las páginas no administrativas. El mensaje personal no se traduce.
- **IN-FR-012**: Si el envío falla, la invitación DEBE conservarse y mostrarlo; reintentar no duplica correos de un mismo envío.
- **IN-FR-013**: Reenviar DEBE generar un enlace nuevo, invalidar el anterior y reiniciar los 7 días, con un máximo de un reenvío por minuto y por invitación.

**Aceptar**

- **IN-FR-014**: El enlace DEBE ser imposible de adivinar, caducar a los 7 días, servir una sola vez y no aparecer en registros ni poder recuperarse desde la administración.
- **IN-FR-015**: La aceptación DEBE exigir lo mismo que el registro en contraseña (dos veces), documentos legales vigentes y edad mínima, sin captcha: el enlace recibido es la prueba. Los intentos sobre el enlace se limitan por IP.
- **IN-FR-016**: La aceptación no la frena ni consume el límite de altas por IP.
- **IN-FR-017**: Crear la cuenta verificada, registrar las aceptaciones, abonar el saldo y marcar la invitación como aceptada DEBE ocurrir todo o nada, y una sola vez.
- **IN-FR-018**: La cuenta creada por invitación DEBE ser una cuenta normal: mismos derechos, protecciones, recuperación de contraseña, borrado y exportación, salvo la exención de IN-FR-031.
- **IN-FR-030**: El regalo DEBE cobrarse solo desde el enlace de invitación; registrarse o verificar el correo por otra vía no abona nada. Si al aceptar ya existe una cuenta verificada con ese correo, DEBE conservarse, quedar con la contraseña que la persona fija en ese momento, cerrar todas sus sesiones anteriores (web y apps), registrar las aceptaciones y abonar el regalo una sola vez, sin repetir la bienvenida. Una cuenta bloqueada se trata como enlace no válido.
- **IN-FR-031**: El administrador PUEDE marcar «sin tope diario» al invitar (desmarcado por defecto); esa cuenta queda exenta del tope diario de las cuentas sin compras, nunca del freno global. La exención se audita.

**Saldo**

- **IN-FR-019**: El regalo DEBE abonarse como saldo gratuito, con su movimiento en el ledger identificado ante la persona como «saldo de regalo»; el motivo del administrador no se le muestra.
- **IN-FR-020**: La caducidad se cuenta desde la aceptación y vale hasta el final del día en Europe/Madrid. Con caducidad, se aplican el orden de consumo y el aviso previo de siempre; sin caducidad, se consume después del saldo gratuito que caduca y antes del comprado.
- **IN-FR-021**: El regalo NO genera factura, pago ni ingreso y no convierte la cuenta en «cuenta con compras».
- **IN-FR-022**: El saldo de bienvenida, si está configurado, se concede además del regalo, con sus reglas actuales (una vez por forma normalizada del correo).
- **IN-FR-023**: Las estadísticas DEBEN poder distinguir el saldo regalado por invitación y las altas que vienen de una invitación.

**Estados, auditoría, privacidad**

- **IN-FR-024**: La lista DEBE mostrar los estados «pendiente», «envío fallido», «caducada», «anulada» y «aceptada», paginada y ordenable como el resto de listados largos, sin desbordarse a 320 px.
- **IN-FR-025**: Crear, reenviar, anular y borrar datos DEBEN quedar en la auditoría con administrador, fecha, identificador de la invitación, importe, caducidad y motivo (cuando lo haya), sin correo ni mensaje. «A quién» se resuelve por la invitación y, si se aceptó, por la cuenta.
- **IN-FR-026**: A los 30 días de caducar o anularse, DEBEN borrarse solos el correo, el mensaje personal y el enlace. Al aceptarse, la invitación deja de guardar su propia copia del correo y del mensaje.
- **IN-FR-027**: Las páginas públicas (registro, inicio de sesión, recuperación y enlace de invitación) NO DEBEN permitir averiguar si un correo está invitado o tiene cuenta; solo quien tiene un enlace válido ve su correo.
- **IN-FR-028**: El borrado y la exportación de la cuenta DEBEN incluir los datos de su invitación; ni los registros ni la auditoría guardan correos, mensajes o enlaces.
- **IN-FR-029**: Invitar, aceptar, reenviar y anular DEBEN funcionar sin JavaScript y cumplir WCAG 2.2 AA.

### Key Entities

- **Invitación**: dirección de correo, saldo de regalo, caducidad del saldo, mensaje personal, idioma, motivo, administrador que invita, estado, fechas de creación, último envío, caducidad del enlace y resolución, y la cuenta resultante si se aceptó.
- **Cuenta**: la cuenta normal de la plataforma, creada ya verificada.
- **Saldo de regalo**: saldo gratuito abonado al aceptar, con o sin caducidad.
- **Entrada de auditoría**: registro inmutable de cada acción del administrador, sin datos personales.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: El administrador envía una invitación en menos de 1 minuto desde la sección de usuarios.
- **SC-002**: La persona invitada pasa del correo a su panel con el saldo en menos de 2 minutos y sin ningún segundo correo de verificación.
- **SC-003**: En el 100 % de las invitaciones aceptadas, incluidos envíos repetidos y simultáneos, el saldo se abona exactamente una vez; en las no aceptadas, nunca.
- **SC-004**: El 100 % de las acciones sobre invitaciones aparece en la auditoría.
- **SC-005**: Ningún correo de una invitación caducada o anulada permanece en la base de datos activa más de 31 días.
- **SC-006**: El saldo regalado no altera la cifra de ingresos ni genera facturas.

## Assumptions

Decididos al redactar; el propietario puede cambiarlos.

- El saldo regalado respeta las protecciones de las cuentas sin compras, salvo la exención del tope diario elegida al invitar.
- Se puede invitar sin regalo (importe 0). El máximo (100.000 créditos) y el horizonte de caducidad (365 días) son los de los ajustes manuales.
- El motivo es obligatorio al crear y al anular, como en otras acciones con dinero; reenviar no lo pide.
- Regalar saldo a una cuenta existente se hace con el ajuste manual de su ficha, que no cambia con esta funcionalidad.
- La invitación no se asocia a una app de origen; tras aceptar, la persona ve sus apps en el panel.
- Tras aceptar se inicia sesión en la web, como tras verificar un correo.
- No hay un tope de invitaciones por día: solo invita el administrador y de una en una.
- El borrado de datos a petición del invitado se pide al correo de soporte y lo ejecuta el administrador. Las copias de seguridad siguen su plazo habitual de 30 días.
- Tras borrar el correo, la auditoría conserva el identificador, el importe y las fechas; de una invitación no aceptada ya no se puede saber a quién se dirigió (consecuencia de la decisión 8).
- No hay aviso al administrador por correo cuando alguien acepta; lo ve en la lista.

## Dudas resueltas

- **D-1** (2026-12-23): la exención del tope diario se elige en cada invitación (IN-FR-031).
- **D-2** (2026-12-23, revisada el mismo día): el regalo se cobra solo desde el enlace, con contraseña nueva y cierre de las demás sesiones (IN-FR-030). Sustituye a «se abona al verificar», que permitía que un tercero registrara antes la dirección y conservara la contraseña de la cuenta con regalo.

## Dependencias

- Spec 007 (idiomas): solo para elegir idioma (IN-FR-011). Sin ella, todo en español.
- Profesional legal: tratamiento del correo de una persona sin cuenta (base jurídica e información en el propio correo).

## Fuera de alcance

Carga masiva o por fichero, invitaciones entre usuarios o programas de recomendación, códigos promocionales, alta con contraseña puesta por el administrador, invitación desde las apps o por la API, y regalar saldo «como comprado».

## Enmiendas a documentos

Se aplican al planificar; esta especificación no las hace.

- `Historias.md`: requisitos `BE-FR` nuevos (coordinar numeración con las ramas 007 y 008); BE-FR-01 (el registro deja de ser la única alta y la invitación no lleva captcha); BE-FR-02 (cuenta verificada por invitación); BE-FR-11 (límite de altas); BE-FR-13 y BE-FR-14 (saldo gratuito **sin caducidad**, que hoy no existe); BE-FR-45 (límites del enlace y del reenvío); BE-FR-50 (invitar desde usuarios); BE-FR-54 (regalos y altas por invitación); BE-FR-55 (acciones nuevas); BE-FR-58 (correo de invitación); BE-FR-68 (sustitución de una cuenta sin verificar); BE-FR-83 (retención de 30 días); §6 (modelo de datos).
- `ARCHITECTURE.md` (§3): dueña de las invitaciones (previsiblemente `accounts`, que ya puede usar `audit`, `notifications`, `legal` y `credits`).
- Documentos legales: política de privacidad (datos de personas invitadas sin cuenta, plazo de 30 días) y, si procede, términos (saldo de regalo y su caducidad).
- `docs/operaciones/migraciones.md`: la migración de la funcionalidad.
