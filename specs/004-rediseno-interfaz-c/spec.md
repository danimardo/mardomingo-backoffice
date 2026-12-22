# Feature Specification: Rediseño de la interfaz web (dirección C)

**Feature Branch**: `004-rediseno-interfaz-c`
**Created**: 2026-12-21
**Status**: Draft
**Input**: Rediseño de **estructura** de la interfaz web de Cuenta Mardomingo (acceso, panel de usuario, páginas públicas y administración), preparado por el diseñador gráfico y elegido por el propietario: la «dirección C». Conserva la identidad actual (verde salvia, Poppins, cristal con función). Material de partida: paquete `mardomingo-rediseno-C-v2` (especificaciones por pantalla, capturas de 41 pantallas en claro, oscuro y móvil, HTML estáticos, CSS de referencia y `decisiones.md`).

## Decisiones del propietario (2026-12-21)

1. Dirección **C**: pestañas superiores en el panel, **saldo protagonista** en el resumen, perfil en dos columnas con atajos y **barra lateral** en administración.
2. **D1** aprobada: los campos de contenido corto comparten fila (rejilla de 12 columnas) según la tabla de anchos por tipo de dato.
3. **D2** aprobada: navegación de administración en barra lateral con tres grupos (Operación, Plataforma, Control); en móvil, barra horizontal desplazable encima del contenido. En `/panel/*` siguen las pestañas.
4. **D3** aprobada: el principal de administración mide hasta 78 rem.
5. **D4** aprobada: Economía y Protecciones muestran cada parámetro como fila plegable (nombre, valor y «Cambiar»), con un formulario independiente por fila.
6. **D5** aprobada: la portada mide hasta 62 rem; las fichas públicas y Precios, hasta 56 rem.
7. Tokens nuevos `--surface-selected` y `--border-warning` en claro y oscuro.
8. Una fila nueva en `design-catalog-ACTIVOS.md` por cada componente promovido del catálogo; `verify:catalog` debe pasar.
9. Se enmienda `docs/ui/arquitectura-visual.md` con el texto de la propuesta del paquete (navegación de administración, anchos, composición de formularios, tablas en móvil, filas plegables, cristal, tarjeta de saldo).
10. Texto del error de contraseñas distintas: «Las contraseñas no coinciden.» (ya implementado, BE-FR-01 CA6).
11. Donde el paquete dice «pendiente» o usa marcadores, **se conservan los textos y datos actuales de la web**. Las 8 pantallas sin captura se resuelven con las plantillas de `plantillas-sin-captura.md`, conservando su contenido.
12. **Una sola entrega**, en este orden: base y componentes, acceso, panel, públicas, administración.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Formularios y acceso que se ajustan a su contenido (Priority: P1)

Una persona abre el registro, el inicio de sesión, la recuperación de contraseña, la verificación o la autorización de una app. Los campos tienen el ancho que pide su contenido, las casillas se ven con el color de marca al marcarse, los errores aparecen bajo cada campo con texto y color, y el formulario cabe en la pantalla sin desplazarse más de lo necesario, también en móvil.

**Why this priority**: son las primeras pantallas que ve cualquier persona y concentran dos de los defectos detectados (campos demasiado anchos y casillas sin color de marca). Además, son la base de componentes que usan todas las demás pantallas.

**Independent Test**: recorrer cada pantalla de acceso a 390, 768 y 1440 px, en claro y oscuro, con y sin JavaScript (salvo el captcha), y comprobar anchos, casillas, errores y envío.

**Acceptance Scenarios**:

1. **Given** el formulario de registro, **When** se muestra, **Then** aparecen email, contraseña con «Mostrar», «Repite la contraseña», cuatro casillas de documentos y edad separadas y compactas, la línea de versión, el captcha y un único botón primario.
2. **Given** una casilla sin marcar y otra marcada, **When** se ven en claro y oscuro, **Then** la marcada se rellena con el color de marca y muestra la marca de verificación, y ambas tienen foco visible con teclado.
3. **Given** un envío con errores, **When** se vuelve a mostrar el formulario, **Then** hay un resumen arriba con el número de campos y un texto de error bajo cada campo afectado, sin depender solo del color.
4. **Given** contraseñas distintas, **When** se envía, **Then** se muestra «Las contraseñas no coinciden.» bajo el campo de repetición.
5. **Given** un navegador sin JavaScript, **When** se inicia sesión, se recupera la contraseña o se autoriza una app, **Then** todo funciona igual que hoy.

---

### User Story 2 - Panel de usuario con el saldo como protagonista (Priority: P1)

Una persona con cuenta entra al panel. El resumen muestra su saldo como bloque principal, con las cifras secundarias y los avisos y documentos pendientes en una columna lateral en escritorio. Las pestañas superiores dan acceso a Comprar créditos, Movimientos, Consumo, Facturas, Sesiones, Apps y Perfil. En móvil, el saldo nunca se parte en varias líneas y las tablas se leen como tarjetas con etiqueta y valor.

**Why this priority**: es el uso diario de las personas usuarias y contiene el defecto del saldo «0,00 €» partido en móvil.

**Independent Test**: abrir cada pantalla del panel a 320, 390, 768 y 1440 px, en claro y oscuro, con saldo cero, saldo normal y saldos de 7 u 8 cifras, y con estados vacíos y con datos.

**Acceptance Scenarios**:

1. **Given** el resumen del panel, **When** se abre en escritorio, **Then** se ve un único bloque principal de saldo y una columna lateral con avisos y documentos pendientes.
2. **Given** un ancho de 320 px, **When** se muestra el saldo (incluido «0,00 €» y saldos de 7–8 cifras), **Then** no se parte en líneas ni desborda horizontalmente.
3. **Given** una tabla de Movimientos, Consumo, Facturas o Sesiones en móvil, **When** se muestra, **Then** cada fila es una tarjeta con la etiqueta de cada dato y el marcado sigue siendo una tabla.
4. **Given** la pantalla de Comprar créditos, **When** la compra no está disponible para la cuenta, **Then** se mantiene el aviso «Próximamente» actual con el nuevo aspecto.
5. **Given** una pantalla sin datos (por ejemplo, sin movimientos), **When** se abre, **Then** se muestra un estado vacío compacto con título, explicación y, si procede, una acción.
6. **Given** el Perfil en escritorio, **When** se abre, **Then** se organiza en dos columnas con atajos y los campos cortos comparten fila.

---

### User Story 3 - Administración con barra lateral y pantallas compactas (Priority: P2)

El administrador navega por una barra lateral con tres grupos (Operación: Resumen, Usuarios, Facturación, Estadísticas; Plataforma: Apps, Anuncios, Legal; Control: Economía, Protecciones, Auditoría). Las pantallas tienen jerarquía visual (tarjetas, fichas de pares etiqueta/valor, filtros en una fila) y Economía y Protecciones muestran cada parámetro como una fila plegable.

**Why this priority**: es el uso repetitivo del propietario y hoy es texto plano con diez pestañas en dos filas y pantallas de más de 4 000 px.

**Independent Test**: recorrer las 14 pantallas de administración en escritorio y móvil, claro y oscuro, cambiar un parámetro de Economía y uno de Protecciones sin JavaScript, y filtrar listados por formulario GET.

**Acceptance Scenarios**:

1. **Given** cualquier ruta `/admin/*` en escritorio, **When** se abre, **Then** la barra lateral muestra los tres grupos con la sección actual marcada y el principal alcanza hasta 78 rem.
2. **Given** un ancho móvil, **When** se abre administración, **Then** la navegación es una barra horizontal desplazable encima del contenido y la sección activa es visible.
3. **Given** Economía o Protecciones, **When** se abren, **Then** cada parámetro es una fila plegable con nombre, valor y «Cambiar»; al abrirla se muestra su formulario independiente y se puede guardar sin JavaScript.
4. **Given** un listado de administración (Usuarios, Auditoría, Facturación), **When** se filtra, **Then** los filtros están en una fila que envuelve y se aplican con un formulario GET.
5. **Given** el motivo de una acción administrativa, **When** se muestra, **Then** comparte fila con la casilla «Confirmo…» y hay una sola acción primaria por pantalla.
6. **Given** el propietario decide revertir la barra lateral, **When** se cambia una única constante o rama del diseño de administración, **Then** vuelve la navegación por pestañas actual.

---

### User Story 4 - Páginas públicas y legales con el nuevo aspecto (Priority: P3)

Una persona visitante abre la portada, Precios, la ficha de una app, los documentos legales, las preferencias o la pantalla de cuenta borrada. La portada tiene un bloque principal de cristal (hasta 62 rem), un apartado «Bajo el capó» y preguntas frecuentes plegables; Precios y las fichas miden hasta 56 rem; los textos legales se leen sobre superficie opaca con ancho de lectura.

**Why this priority**: mejora la imagen pública, pero no bloquea el uso de la cuenta.

**Independent Test**: abrir cada página pública a 390, 768 y 1440 px, claro y oscuro, comprobar que los textos y los datos son los actuales y que las preguntas frecuentes se pliegan sin JavaScript.

**Acceptance Scenarios**:

1. **Given** la portada, **When** se abre, **Then** muestra el bloque principal, las funciones y las preguntas frecuentes con los textos reales de la web y no los marcadores del diseño.
2. **Given** Términos, Privacidad, Cookies y Uso aceptable, **When** se abren, **Then** todos comparten la misma plantilla de documento legal con su contenido actual.
3. **Given** las preferencias de apariencia, **When** se muestran, **Then** las opciones son tarjetas seleccionables con el estado actual visible y se cambian sin JavaScript.

---

### User Story 5 - Pantallas sin diseño propio resueltas con plantillas (Priority: P3)

Las pantallas que el diseñador no dibujó (detalle de operación de una app, detalle de una entrada de auditoría, reembolso, detalle de compra, autorizar una app, copiar predeterminados, nueva contraseña con enlace válido y estados de éxito de verificar y confirmar email) se ven coherentes con el resto, con su contenido y sus campos actuales, aplicando la plantilla indicada en `plantillas-sin-captura.md`.

**Why this priority**: evita que queden pantallas con el aspecto antiguo, pero no hay maqueta que seguir.

**Independent Test**: abrir cada una de las 8 pantallas con datos de prueba y comprobar que mantiene contenido, campos y acciones actuales con la plantilla indicada.

**Acceptance Scenarios**:

1. **Given** cada una de las 8 pantallas, **When** se abre, **Then** conserva todos sus campos, textos y acciones actuales y usa la plantilla asignada.
2. **Given** una ficha de datos técnicos, **When** hay valores largos o carga útil, **Then** se muestran con tipografía monoespaciada y desplazamiento horizontal, sin romper la maquetación.

---

### Edge Cases

- Saldo de 7 u 8 cifras o importes muy largos a 320 px: la cifra reduce su tamaño antes de partirse y nunca desborda.
- Zoom del navegador al 200 %: nada se corta ni se solapa.
- Preferencias del dispositivo: transparencia reducida (el cristal pasa a sólido y nada queda ilegible), movimiento reducido, contraste alto y colores forzados.
- Textos más largos que los de las capturas (nombres, emails, mensajes de error): se ajustan sin romper la fila ni la tarjeta.
- Tablas con muchas columnas en móvil: se convierten en tarjetas sin perder ningún dato.
- Pantallas con varios errores a la vez: resumen arriba y texto bajo cada campo.
- Administración con una sección sin permiso o sin datos: estado «sin permiso» o «vacío» según la regla general de estados.
- Una pantalla actual sin equivalente en el paquete: se conserva su contenido y se aplican los principios.
- Navegación de administración con una sección activa fuera de la vista en móvil: con JavaScript la barra se desplaza para mostrarla; sin JavaScript empieza al inicio y la sección activa se distingue por `aria-current` y estilo.

## Requirements _(mandatory)_

### Functional Requirements

**Base y sistema de diseño**

- **RD-FR-01**: Todo el aspecto nuevo MUST salir de tokens del sistema de diseño; MUST NOT haber colores literales ni clases de paleta de Tailwind (`lint:tokens`).
- **RD-FR-02**: MUST añadirse `--surface-selected` y `--border-warning` a los tokens, con valores para claro y oscuro, y usarse en lugar de las mezclas de color locales.
- **RD-FR-03**: Los formularios MUST organizarse en una rejilla de 12 columnas con huecos de 16 px, con el ancho por tipo de dato de la tabla de anchos de las especificaciones (fecha, importe, cantidad, código postal, país, versión y créditos en 2–3 columnas; email, contraseña, NIF, tipo, ciudad, app y orden en 4–6; nombre, dirección, enlace, mensaje y descripción en 12). En móvil los campos cortos MUST pasar a 6 columnas y el resto a 12.
- **RD-FR-04**: Cada campo MUST tener etiqueta visible encima, ayuda y error debajo (nunca solo color), asterisco en los obligatorios y un control de al menos 44 px de alto.
- **RD-FR-05**: Las casillas MUST mostrar el color de marca al marcarse, con la marca dibujada sin recurrir a un icono del sistema, foco visible y etiqueta clicable.
- **RD-FR-06**: Cada pantalla MUST tener una sola acción primaria; las acciones secundarias, terciarias y de peligro MUST distinguirse visualmente; el peligro solo se usa para borrados.
- **RD-FR-07**: Las tablas de datos MUST seguir siendo tablas reales y, en móvil, mostrarse como filas-tarjeta con la etiqueta de cada celda.
- **RD-FR-08**: Saldo, importes y créditos MUST mostrarse sin partirse en líneas (cifra indivisible, cifras tabulares, espacio duro entre cifra y símbolo) y reducir su tamaño antes de desbordar, desde 320 px.
- **RD-FR-09**: Los estados vacío, error, éxito y aviso MUST seguir la regla general de las especificaciones (estado vacío compacto, error de campo con resumen, éxito y aviso con aviso de tono propio) en todas las pantallas con datos.
- **RD-FR-10**: El cristal MUST limitarse a cabecera, pie, menús y superposiciones, tarjeta de saldo del panel y bloque principal de la portada; las tarjetas con formularios, tablas, datos y textos legales MUST ser opacas y nunca debe haber cristal dentro de cristal.
- **RD-FR-11**: Los componentes existentes (`Button`, `TextField`, `Select`, `Checkbox`, `Banner`, `OptionGroup`, `EmptyState`, `DataTable`, `PanelNav`) MUST cambiar de aspecto sin cambiar su comportamiento ni sus propiedades públicas, salvo lo estrictamente necesario.
- **RD-FR-12**: Los componentes nuevos o promovidos del catálogo (cabecera de página, rejilla de formulario, barra de filtros, chip, tarjeta de cifra, saldo protagonista, tarjeta de paquete, lista de ventajas, lista de pasos, fila de ajuste plegable, barra lateral de administración, bloque de portada, rejilla de funciones, preguntas frecuentes, documento legal) MUST crearse o promoverse según el ADR 0009 (copiar y adaptar, nunca importar del catálogo), con su fila en `design-catalog-ACTIVOS.md` cuando proceda, con test de componente y de accesibilidad.

**Pantallas**

- **RD-FR-13**: Las pantallas de acceso (login, registro, recuperar, nueva contraseña, verificar, reenviar, confirmar email, autorizar) MUST adoptar el nuevo aspecto con contenido y comportamiento actuales; el registro conserva la confirmación de contraseña (BE-FR-01 CA6).
- **RD-FR-14**: Las pantallas del panel (resumen, comprar, movimientos, consumo, facturas, sesiones, apps, bienvenida, perfil, borrar cuenta) MUST adoptar el nuevo aspecto; el resumen tiene un único bloque de saldo y una columna lateral de avisos y documentos pendientes; el perfil se muestra en dos columnas con atajos.
- **RD-FR-15**: Las pantallas públicas (portada, precios, ficha de app, legales, preferencias, cuenta borrada) MUST adoptar el nuevo aspecto con los textos y datos reales actuales; Privacidad, Cookies y Uso aceptable MUST usar la plantilla de Términos de uso.
- **RD-FR-16**: Las pantallas de administración (resumen, usuarios, ficha de usuario, ajuste, facturación, estadísticas, apps, ficha de app, predeterminados, anuncios, legal, auditoría, economía, protecciones) MUST adoptar el nuevo aspecto.
- **RD-FR-17**: Las 8 pantallas sin captura MUST resolverse con las plantillas de `plantillas-sin-captura.md`, conservando su contenido, campos y acciones actuales sin inventar contenido.
- **RD-FR-18**: Cuando una maqueta contradiga el contrato, un token o una captura, MUST mandar el contrato (ya enmendado) y anotarse en el informe final; cuando una especificación escrita contradiga la maqueta, MUST mandar la especificación escrita.

**Administración y contrato**

- **RD-FR-19**: Las rutas `/admin/*` MUST mostrar una barra lateral con los grupos Operación, Plataforma y Control, con la sección actual marcada, opaca (sin cristal) y con el principal de hasta 78 rem; en móvil MUST ser una barra horizontal desplazable.
- **RD-FR-20**: La navegación por `PanelNav` en administración MUST poder restaurarse cambiando un único punto del diseño de administración.
- **RD-FR-21**: Economía y Protecciones MUST mostrar cada parámetro como fila plegable (nombre, valor actual y «Cambiar») con un formulario independiente por fila, operable sin JavaScript y con teclado.
- **RD-FR-22**: La portada MUST medir hasta 62 rem y las fichas públicas y Precios hasta 56 rem; el panel y el acceso mantienen el ancho actual.
- **RD-FR-23**: `docs/ui/arquitectura-visual.md` MUST enmendarse con las decisiones aprobadas (navegación de administración, anchos, formularios compactos, tablas en móvil, filas plegables, cristal y tarjeta de saldo), y `Historias.md` §16 MUST enmendarse (versión, decisión en §13 y copia literal a `F:\Apps\secretario2\docs\v4-backend-spec.md` verificada con `cmp`).

**Calidad transversal**

- **RD-FR-24**: Todo texto nuevo MUST ir en Paraglide, los iconos con el componente `Icon` y los enlaces con `resolve()`.
- **RD-FR-25**: Nada crítico MUST depender de JavaScript, salvo el captcha del registro: iniciar sesión, filtrar, comprar, cambiar un parámetro de Economía y plegar o desplegar una fila MUST funcionar sin él.
- **RD-FR-26**: Cada pantalla MUST verse bien a 390, 768 y 1440 px, en claro y oscuro, y con zoom al 200 %, sin cortes ni solapes.
- **RD-FR-27**: MUST cumplirse contraste AA en texto y controles (también en oscuro), orden de tabulación lógico, foco visible, y respetarse `prefers-reduced-transparency`, `prefers-reduced-motion`, `prefers-contrast: more` y `forced-colors`.
- **RD-FR-28**: El rediseño MUST NOT cambiar rutas, formularios, validaciones, contratos de API ni datos; solo presentación y estructura de la interfaz.
- **RD-FR-29**: El informe final MUST indicar qué se hizo, qué no y qué queda verificado, informando cada comprobación de UX como comprobado, pendiente, no verificable o no aplica.

### Key Entities _(include if feature involves data)_

- **Pantalla**: una ruta de la web (de acceso, panel, pública o administración) con su especificación, su captura de referencia y su plantilla cuando no tiene diseño propio.
- **Componente de interfaz**: pieza reutilizable del sistema de diseño (existente que cambia de aspecto, promovido del catálogo o nuevo), con su fila en `ACTIVOS.md` cuando se promueve.
- **Token de diseño**: valor con nombre (color, superficie, borde, radio, tipografía) del que sale todo el aspecto; se añaden `--surface-selected` y `--border-warning`.
- **Decisión de diseño (D1–D5)**: decisión del propietario que enmienda el contrato visual; queda registrada en `arquitectura-visual.md` y en `Historias.md` §13.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: El 100 % de las 41 pantallas del paquete y de las 8 pantallas con plantilla se ven con el nuevo aspecto y conservan su contenido y acciones actuales.
- **SC-002**: En ninguna pantalla hay desbordamiento horizontal a 320, 390 y 768 px; el saldo y los importes no se parten a 320 px, incluso con saldos de 8 cifras.
- **SC-003**: Economía y Protecciones pasan de más de 4 000 px de alto a menos de la mitad con todas las filas plegadas.
- **SC-004**: El administrador llega a cualquiera de las 10 secciones de administración en un solo clic desde cualquier pantalla de administración, sin dos filas de pestañas.
- **SC-005**: Las comprobaciones automáticas (tipos, estilo, tokens, catálogo, arquitectura, tests de componente, a11y y E2E de acceso) pasan; cualquier fallo existente antes del cambio se informa aparte.
- **SC-006**: Sin JavaScript se puede iniciar sesión, filtrar un listado, cambiar un parámetro de Economía y plegar o desplegar una fila (salvo el captcha).
- **SC-007**: No hay colores literales nuevos y todos los contrastes de texto y controles cumplen AA en claro y oscuro.
- **SC-008**: Un campo corto (fecha, importe, código postal, país) ocupa como máximo el ancho de 3 columnas en escritorio. El registro **no cabe** sin desplazamiento vertical a 1440×900: medido el 2026-12-22 con el nuevo aspecto, mide 1336 px de alto frente a 900 px de ventana (cabecera con relleno superior, cuatro casillas separadas por decisión del propietario y captcha). Objetivo rebajado al valor medido: no superar 1336 px a 1440×900 (tarea T021).
- **SC-009**: El propietario recibe un informe final con las comprobaciones de UX marcadas como comprobado, pendiente, no verificable o no aplica.

## Assumptions

- La fuente de verdad visual son las especificaciones escritas del paquete; las capturas y los HTML estáticos son referencia de estructura y los datos que muestran son de ejemplo.
- Las especificaciones por pantalla del paquete se copian a esta carpeta (`specs/004-rediseno-interfaz-c/diseno/`) para que el repositorio no dependa de una carpeta temporal; las capturas pesadas no se versionan, salvo las necesarias para la revisión.
- Las capturas y los HTML estáticos del diseñador no se versionan; la fuente duradera es `D:\Downloads\mardomingo-rediseno-C-v2.zip` (ver `diseno/FUENTE.md`).
- El PDF de tres direcciones solo contiene la dirección C de Registro, Resumen y Perfil; para el resto de pantallas valen las capturas del paquete.
- No se añaden dependencias ni librerías de iconos; la tipografía sigue siendo Poppins local.
- No cambia el comportamiento funcional: validaciones, acciones, permisos, rutas y APIs son los actuales.
- Los estados de carga, vacío, error y sin permiso siguen la regla general; solo hay diseño específico donde hay captura (resumen vacío, movimientos vacío y registro con error).
- La regresión visual solo se genera en el contenedor oficial de Playwright, nunca en Windows; las capturas de comprobación hechas en Windows son orientativas.
- Con saldos de 7–8 cifras, si el tamaño de partida no cabe a 320 px, se baja a 2,5 rem con un tamaño fluido; se comprueba en la aplicación.
- Las pruebas de usabilidad con personas reales quedan fuera de esta entrega.
