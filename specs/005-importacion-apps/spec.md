# Feature Specification: Importación y exportación de aplicaciones mediante un fichero JSON

**Feature Branch**: `005-importacion-apps`
**Created**: 2026-12-21
**Status**: Draft
**Input**: Petición del propietario: dar de alta una app (por ejemplo Secretario) y sus operaciones importando un fichero JSON documentado que redacta el programador de la app o su agente de IA, en lugar de crearlas a mano en el panel o por _seed_. Spec independiente del rediseño de interfaz (004), que avanza en paralelo en otra rama.

## Decisiones del propietario (2026-12-21)

1. **Quién importa**: solo el administrador, desde el panel (`/admin/apps`), con validación y **vista previa** de lo que se va a crear antes de confirmar. No hay endpoint de API de importación ni herramienta de línea de comandos.
2. **Quién decide el dinero**: el fichero **propone** (modelo, modelos de respaldo, tope de coste, margen) y el administrador **aprueba**: en la vista previa puede editar esos valores. Los modelos solo pueden ser de la lista aprobada y los topes tienen un máximo. Nada que cueste dinero se fija sin su decisión.
3. **Re-importar una app que ya existe**: **crea y añade lo que falte**. Añade operaciones nuevas y **nunca modifica ni sustituye** las operaciones, los precios ni la configuración existentes.
4. **Alcance del fichero**: identidad de la app, sus operaciones y su esquema de sincronización. Quedan fuera los ajustes y sobrescrituras por app, los valores predeterminados de sincronización, los anuncios y los textos legales.
5. **Exportar**: un botón en la ficha de la app descarga su JSON en el mismo formato, que se puede volver a importar (copia de seguridad y ejemplo real).
6. **Estado tras importar**: en la vista previa el administrador marca, operación por operación, si queda **activa**; las no marcadas quedan **inactivas**.
7. **Documentación**: una guía en Markdown pensada para que un agente de IA genere el fichero, y un **JSON Schema** que valida el resultado; ambos en el repositorio y descargables desde el propio back office.
8. **Auditoría**: cada importación queda en el registro de auditoría (quién, cuándo, qué se creó o añadió), sin guardar el fichero entero.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Dar de alta una app nueva importando su fichero (Priority: P1)

El programador de una app nueva (o su agente de IA) lee la guía, genera un fichero JSON y se lo envía al propietario. El administrador lo sube en el panel. El sistema valida el fichero y le muestra una vista previa: la app que se creará, cada operación con el modelo y el tope propuestos (editables), y las que quedarán activas. Al confirmar, la app y sus operaciones existen, con el estado elegido.

**Why this priority**: es el valor central pedido: no dar de alta a mano cada app ni cada operación, y que quien conoce la app la describa.

**Independent Test**: con un fichero válido de una app que no existe, subirlo, revisar la vista previa, cambiar un tope, marcar una operación como activa, confirmar y comprobar que la app y sus operaciones aparecen en el panel con los valores aprobados.

**Acceptance Scenarios**:

1. **Given** un fichero válido de una app nueva, **When** el administrador lo sube, **Then** ve una vista previa con la app, sus operaciones, los valores propuestos de modelo y tope y una casilla de activación por operación, y todavía no se ha creado nada.
2. **Given** la vista previa, **When** el administrador cambia el tope de una operación y confirma, **Then** la operación se crea con el tope que él puso y no con el del fichero.
3. **Given** la vista previa, **When** confirma sin marcar ninguna casilla, **Then** la app y todas sus operaciones se crean inactivas.
4. **Given** una operación marcada como activa y sin modelo asignado, **When** intenta confirmar, **Then** se le impide y se le indica que una operación activa necesita modelo.
5. **Given** una importación confirmada, **When** se consulta el registro de auditoría, **Then** hay una entrada con quién importó, cuándo, el motivo, la app y las operaciones creadas, y sin el contenido del fichero.
6. **Given** la vista previa, **When** el administrador intenta confirmar sin motivo o con un motivo de más de 500 caracteres, **Then** se le impide y no se crea nada.

---

### User Story 2 - Añadir operaciones a una app que ya existe (Priority: P1)

Una app ya dada de alta (como Secretario, con sus 11 operaciones) necesita operaciones nuevas. El programador actualiza su fichero y el administrador lo vuelve a importar. El sistema detecta que la app existe, muestra qué operaciones son nuevas y cuáles ya existen, y al confirmar solo añade las nuevas, sin tocar nada de lo que ya funciona.

**Why this priority**: es el caso inmediato (Secretario necesita `describe_prompt` y `describe_snippet`) y protege lo que ya está en producción.

**Independent Test**: sobre una app existente con operaciones activas y precios, importar un fichero con dos operaciones nuevas y las existentes, confirmar y comprobar que solo se añaden las dos nuevas y que las demás quedan idénticas.

**Acceptance Scenarios**:

1. **Given** una app existente y un fichero con operaciones nuevas y existentes, **When** el administrador lo sube, **Then** la vista previa separa «se añadirán» de «ya existen, no se tocan».
2. **Given** una operación que ya existe con valores distintos a los del fichero, **When** se confirma, **Then** la operación existente queda exactamente como estaba y la vista previa lo ha avisado.
3. **Given** una app existente cuya identidad en el fichero difiere (nombre, enlaces, orígenes), **When** se confirma, **Then** la identidad de la app no cambia y la vista previa avisa de las diferencias.
4. **Given** un esquema de sincronización distinto al de la app existente, **When** se confirma, **Then** el esquema existente no se modifica y la vista previa lo avisa.
5. **Given** un fichero sin ninguna operación nueva, **When** se sube, **Then** la vista previa indica que no hay nada que añadir y no permite confirmar.

---

### User Story 3 - Exportar una app a su fichero (Priority: P2)

El administrador abre la ficha de una app y pulsa «Exportar». Descarga un JSON con la identidad, las operaciones y el esquema de sincronización de esa app, en el mismo formato que se importa.

**Why this priority**: sirve de copia de seguridad y da a los programadores un ejemplo real (por ejemplo el de Secretario); además garantiza que el formato es coherente.

**Independent Test**: exportar una app existente e importar ese mismo fichero en una base vacía; la app y sus operaciones resultan equivalentes.

**Acceptance Scenarios**:

1. **Given** la ficha de una app, **When** el administrador pulsa «Exportar», **Then** descarga un fichero JSON válido según el esquema publicado.
2. **Given** un fichero exportado, **When** se importa en una instalación sin esa app, **Then** la vista previa lo acepta sin errores y reproduce la app y sus operaciones (con los modelos y topes actuales como propuestas).
3. **Given** una app con operaciones activas e inactivas, **When** se exporta, **Then** el fichero no contiene secretos, correos de personas, identificadores internos ni datos de usuarios.

---

### User Story 4 - Documentación para generar el fichero (Priority: P2)

Un programador o su agente de IA descarga desde el back office la guía y el esquema JSON. Con ellos genera un fichero válido a la primera, sabe qué es obligatorio, qué valores admite cada campo y qué decide el administrador.

**Why this priority**: sin una guía clara el formato no resuelve el problema; el agente de IA es quien la usará más.

**Independent Test**: dar solo la guía y el esquema a un agente que no conozca el proyecto, pedirle el fichero de una app de ejemplo y validarlo contra el esquema y contra el importador.

**Acceptance Scenarios**:

1. **Given** el panel de administración, **When** el administrador abre la pantalla de importación, **Then** hay enlaces para descargar la guía y el esquema, y se muestra la versión del formato.
2. **Given** la guía, **When** un agente genera un fichero siguiendo sus ejemplos, **Then** el fichero pasa la validación del esquema y del importador.
3. **Given** el esquema, **When** un fichero contiene un campo desconocido o un valor fuera de rango, **Then** el esquema lo rechaza y el importador da el mismo veredicto.

---

### User Story 5 - Rechazar ficheros inválidos o peligrosos con mensajes claros (Priority: P2)

Un fichero mal formado, con campos desconocidos, con valores fuera de rango o con propuestas de dinero no permitidas se rechaza antes de crear nada, con mensajes que dicen dónde está el error para que el programador lo corrija.

**Why this priority**: el fichero lo redacta un tercero o una IA; la validación estricta protege el dinero y la integridad de los datos.

**Independent Test**: subir una batería de ficheros inválidos y comprobar que ninguno crea nada y que cada uno recibe un mensaje que identifica el campo y la causa.

**Acceptance Scenarios**:

1. **Given** un fichero que no es JSON, **When** se sube, **Then** se rechaza con un mensaje claro y no se crea nada.
2. **Given** un fichero con un campo desconocido, **When** se sube, **Then** se rechaza indicando el campo.
3. **Given** un modelo que no está en la lista aprobada, **When** se sube, **Then** la vista previa lo señala y obliga al administrador a elegir un modelo aprobado o a dejarlo sin asignar.
4. **Given** un tope de coste por encima del máximo permitido, **When** se sube, **Then** la vista previa lo señala y no deja confirmar hasta que el administrador lo corrija.
5. **Given** un fichero que repite la clave de una operación, **When** se sube, **Then** se rechaza indicando la clave repetida.
6. **Given** un fichero que supera el tamaño máximo, **When** se sube, **Then** se rechaza sin procesarlo.
7. **Given** un fichero de una versión de formato que el sistema no entiende, **When** se sube, **Then** se rechaza indicando la versión y las admitidas.

---

### Edge Cases

- Dos administradores (o dos pestañas) confirman la misma importación a la vez: solo una se aplica y la otra recibe un aviso; nunca queda una app a medias.
- La confirmación falla a mitad (error de base de datos): no se crea nada (todo o nada).
- Entre la vista previa y la confirmación, alguien crea una operación con la misma clave: la confirmación la trata como «ya existe» y no la duplica.
- El `slug` del fichero ya existe pero la identidad es otra app (nombre y enlaces totalmente distintos): se avisa de las diferencias y se trata como la misma app; no se renombra nada.
- El `slug` no cumple el formato permitido: se rechaza.
- Fichero con operaciones de tipo `speech` o `transcription`: se exigen sus configuraciones propias según el tipo, como hoy.
- Una operación activa de tipo `chat` sin tokens de salida: se rechaza, igual que en el panel.
- Exportar una app sin operaciones: se exporta un fichero válido con la lista vacía.
- Importar un fichero exportado de la misma app sin cambios: la vista previa indica que no hay nada que añadir.
- Un fichero con valores de ajustes por app o anuncios: se rechaza por campo desconocido; no se ignora en silencio.
- El administrador cierra la vista previa sin confirmar: no queda nada creado ni se registra nada en la auditoría.

## Requirements _(mandatory)_

### Functional Requirements

**Formato y documentación**

- **IM-FR-01**: El sistema MUST definir un formato de fichero JSON de aplicación con un número de versión del formato, la identidad de la app, la lista de operaciones y el esquema de sincronización.
- **IM-FR-02**: La identidad MUST incluir `slug`, nombre, descripción, tipos de cliente, orígenes permitidos, enlaces, versión mínima y recomendada de la app y correo de soporte, con las mismas reglas de validez que hoy tiene el panel.
- **IM-FR-03**: Cada operación MUST incluir clave, nombre, tipo (`chat`, `transcription`, `image` o `speech`), modo (`libre` o `plantilla`), temperatura, tokens de salida, límites de entrada, tiempo máximo, capacidades y grupo, con las reglas de validez que hoy tiene el panel.
- **IM-FR-04**: Cada operación MAY incluir **propuestas** de modelo, modelos de respaldo, tope de coste y margen; son sugerencias que el administrador revisa, no valores definitivos. Los modelos de una configuración de transcripción (principal y de respaldo) son también propuestas: el fichero los trae, pero el administrador los ve, los edita y los aprueba como cualquier otro modelo, y se validan contra los modelos conocidos.
- **IM-FR-05**: El esquema de sincronización MUST admitir categorías con las estrategias `items`, `block` y `keyed`, con las mismas reglas que hoy.
- **IM-FR-06**: El formato MUST rechazar cualquier campo desconocido (validación estricta). Los ajustes por app, los valores predeterminados de sincronización, los anuncios y los textos legales MUST quedar fuera del formato.
- **IM-FR-07**: El sistema MUST publicar una guía en Markdown, escrita para que un agente de IA genere el fichero, con ejemplos completos (incluido el de Secretario), qué campos son obligatorios, qué decide el administrador y los errores típicos.
- **IM-FR-08**: El sistema MUST publicar un JSON Schema del formato, coherente con las reglas de validación reales, y ambos documentos MUST poder descargarse desde el panel de administración.

**Importación**

- **IM-FR-09**: Solo un administrador autenticado MUST poder importar, desde el panel de administración. No habrá endpoint de API de importación ni herramienta de línea de comandos.
- **IM-FR-10**: El sistema MUST validar el fichero completo antes de mostrar la vista previa y MUST NOT crear ni modificar nada antes de la confirmación.
- **IM-FR-11**: La vista previa MUST mostrar la app que se creará o que ya existe, cada operación como «se añadirá» o «ya existe, no se toca», las diferencias de identidad y de sincronización con lo existente (solo informativas), y los errores y avisos con el campo al que se refieren.
- **IM-FR-12**: En la vista previa el administrador MUST poder editar, por cada operación nueva, el modelo, los modelos de respaldo, el tope de coste y el margen, y marcar si queda activa.
- **IM-FR-13**: Los modelos MUST pertenecer a la lista de modelos aprobados, y los topes de coste y márgenes MUST respetar los máximos y mínimos vigentes del sistema; fuera de ellos, la confirmación MUST quedar bloqueada hasta corregirlos.
- **IM-FR-14**: Una operación que quede activa MUST tener modelo asignado (o ser de transcripción con su configuración), igual que hoy.
- **IM-FR-15**: Las operaciones no marcadas como activas MUST crearse inactivas, y la app nueva MUST crearse con el estado por defecto que hoy tiene al darse de alta, sin modo de mantenimiento.
- **IM-FR-16**: Si la app ya existe, la importación MUST añadir únicamente las operaciones cuya clave no exista, y MUST NOT modificar ni sustituir la identidad, la sincronización, la configuración, los precios ni ninguna operación existente.
- **IM-FR-17**: La confirmación MUST ser atómica: o se crea todo lo previsto o no se crea nada, y MUST ser segura frente a confirmaciones simultáneas o repetidas de la misma importación (no duplica).
- **IM-FR-18**: La confirmación MUST usar protección contra falsificación de peticiones entre sitios, igual que el resto de acciones del panel.
- **IM-FR-19**: El sistema MUST limitar el tamaño del fichero y el número de operaciones por fichero, y MUST rechazar lo que lo supere sin procesarlo.
- **IM-FR-20**: Las operaciones importadas MUST seguir las mismas reglas de coste y límites que las creadas a mano (por ejemplo, el tope de coste positivo y los topes frente a los límites globales).

**Exportación**

- **IM-FR-21**: La ficha de una app MUST ofrecer una acción «Exportar» que descargue un JSON válido según el esquema publicado, con la identidad, todas las operaciones (activas e inactivas) y el esquema de sincronización.
- **IM-FR-22**: En el fichero exportado, el modelo, los modelos de respaldo, el tope de coste y el margen vigentes MUST salir como propuestas, de modo que importarlo en otra instalación se comporte igual que cualquier otro fichero.
- **IM-FR-23**: El fichero exportado MUST NOT contener identificadores internos, secretos, credenciales, datos de usuarios ni correos de personas distintos del correo de soporte de la app.
- **IM-FR-24**: Un fichero exportado MUST poder importarse de nuevo sin errores (ida y vuelta).

**Auditoría y privacidad**

- **IM-FR-25**: Cada importación confirmada MUST registrarse en el registro de auditoría con la persona administradora, la fecha, la app y la lista de operaciones creadas, sin guardar el fichero entero ni valores sensibles.
- **IM-FR-26**: Una importación abandonada o rechazada MUST NOT crear nada ni escribir en la auditoría de cambios; los rechazos se registran como evento de diagnóstico sin contenido del fichero.
- **IM-FR-27**: El fichero subido MUST tratarse como dato transitorio: no se guarda en disco ni en base de datos más allá de la petición, salvo el estado mínimo necesario para pasar de la vista previa a la confirmación, que caduca.

- **IM-FR-31**: Toda importación MUST exigir un **motivo** escrito por el administrador (de 1 a 500 caracteres, como en el resto de acciones administrativas) y registrarlo en la auditoría.

**Interfaz y calidad**

- **IM-FR-28**: La pantalla de importación MUST funcionar sin JavaScript (subida por formulario, vista previa y confirmación por formularios) y cumplir accesibilidad AA, con textos en Paraglide y solo tokens del sistema de diseño.
- **IM-FR-29**: Los errores de validación MUST indicar la ruta del campo y la causa en lenguaje comprensible, para que el programador o su agente corrijan el fichero sin ver el código.
- **IM-FR-30**: El importador, el exportador, la guía y el esquema MUST mantenerse coherentes: un test MUST comprobar que el fichero de ejemplo de la guía y el exportado de una app de prueba pasan el esquema y el importador.

### Key Entities _(include if feature involves data)_

- **Fichero de aplicación**: documento con versión de formato, identidad de la app, operaciones y esquema de sincronización. Es transitorio; no se almacena.
- **Aplicación**: la app que se crea o a la que se añade (ya existe en el sistema); su identidad no cambia al re-importar.
- **Operación**: capacidad de IA de la app (clave, tipo, límites, capacidades) con valores de dinero decididos por el administrador.
- **Propuesta de operación**: modelo, respaldos, tope y margen sugeridos por el fichero; solo se convierten en valores reales al confirmar el administrador.
- **Vista previa de importación**: resultado de validar el fichero contra el estado actual; no persiste nada hasta confirmar.
- **Registro de auditoría de importación**: entrada con administrador, fecha, app y operaciones creadas.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Dar de alta una app nueva con 10 operaciones a partir de un fichero válido lleva al administrador menos de 5 minutos, incluida la revisión de modelos y topes.
- **SC-002**: Añadir dos operaciones a una app existente con 11 operaciones se hace con una sola importación y deja las 11 originales exactamente iguales (0 diferencias en sus valores).
- **SC-003**: El 100 % de los ficheros inválidos de la batería de pruebas (JSON roto, campo desconocido, modelo no aprobado, tope excesivo, clave repetida, fichero demasiado grande, versión desconocida) se rechazan sin crear nada y con un mensaje que identifica el campo.
- **SC-004**: Un fichero exportado de cualquier app se vuelve a importar sin errores en el 100 % de los casos de prueba.
- **SC-005**: Un agente de IA que solo dispone de la guía y del esquema genera un fichero válido a la primera en al menos 4 de cada 5 intentos con apps de ejemplo distintas.
- **SC-006**: Ninguna importación crea una operación activa con un valor de dinero que el administrador no haya visto en la vista previa.
- **SC-007**: Tras una importación, el panel de administración muestra la app y sus operaciones con los valores aprobados, y el registro de auditoría contiene exactamente una entrada de esa importación.
- **SC-008**: La importación completa se puede realizar sin JavaScript y pasa las comprobaciones de accesibilidad automáticas sin infracciones graves.
- **SC-009**: El fichero de Secretario añade `describe_prompt` y `describe_snippet` sin cambiar ninguno de los valores de sus 11 operaciones actuales.

## Assumptions

- La lista de modelos aprobados y los máximos y mínimos de tope y margen son los que el sistema ya tiene; esta funcionalidad no los cambia.
- El tamaño máximo del fichero y el máximo de operaciones por fichero se fijan en el plan con valores prudentes (por ejemplo, unos cientos de kilobytes y unas decenas de operaciones) y son ajustes del sistema.
- La app nueva nace con el estado por defecto que hoy tiene al crearse (sin mantenimiento ni obligatoriedad de versión salvo que su política de versión lo indique en el fichero).
- Los textos de la interfaz, la guía y los mensajes de error están en español; la guía puede incluir ejemplos de fichero en JSON, que no se traducen.
- La importación no despliega nada ni cambia la configuración del cliente: la app cliente sigue autenticándose y consumiendo como hoy.
- Esta funcionalidad no incluye una API para que las apps importen su propia definición, ni un modo de actualizar operaciones existentes; ambas cosas quedan para una spec posterior si el propietario las pide.
- Hay un único administrador por base (regla vigente); no se definen permisos distintos para importar.
- La numeración de los requisitos (`BE-FR-xx`) en `Historias.md` se asigna al planificar, tras comprobar el siguiente número libre en la rama principal en ese momento, porque la rama 004 también añade requisitos.
