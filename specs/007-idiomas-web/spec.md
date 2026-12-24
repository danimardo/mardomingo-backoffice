# Feature Specification: Web en varios idiomas

**Feature Branch**: `007-idiomas-web`
**Created**: 2026-12-22
**Status**: Draft
**Input**: «El panel de administración debería ser en español solo, pero el resto de la web debería adaptarse al país de la persona que entra, o por lo menos tener los principales países del mundo, y los que no entren dentro de esos, que se les vea en inglés.»

## Decisiones del propietario (2026-12-22)

1. La administración sigue **solo en español**.
2. El resto de la web está en **español, inglés, francés, alemán, italiano, portugués e hindi**. Cualquier otro idioma ve **inglés**.
3. El idioma se decide por el **idioma del navegador**, no por el país de conexión. La persona puede cambiarlo y se recuerda.
4. Solo las **páginas públicas** tienen dirección propia por idioma (`/precios`, `/en/precios`). El panel y el acceso mantienen su dirección actual.
5. Documentos legales en **español (vinculante) e inglés**. Los demás idiomas ven el inglés.
6. Los **correos** salen en el idioma de la cuenta, guardado al registrarse y editable en el perfil.
7. Se **cobra en euros**. Además se muestra una **equivalencia orientativa** en la moneda de la región del navegador, que la persona puede cambiar.
8. Los tipos de cambio son los del **Banco Central Europeo**, actualizados una vez al día.
9. El contenido escrito en administración tiene **un campo por idioma**; lo que falte se ve en inglés y, si tampoco está, en español.
10. Las traducciones las redacta Claude y **se publican sin revisión previa**; se corrigen cuando alguien avise.

Orden acordado: se implementa **después de publicar el rediseño 004** y **antes** de las ayudas «?» por campo.

**Precisión posterior (propietario, 2026-12-24)**: la decisión 10 no alcanza a los textos legales. Claude redacta la versión inglesa de los documentos legales (y el cambio de la política de cookies) **como borrador**; la publica el propietario. El resto de traducciones las redacta y publica Claude.

**Activación (propietario, 2026-12-24)**: los idiomas quedan activos al desplegar, sin esperar a que se publiquen los textos legales ni la política de cookies y sin interruptor. En las apps de escritorio, los anuncios y los nombres de operaciones y voces siguen en español.

## Actualización tras las specs 008, 009 y 010 (2026-12-24)

- **Invitaciones (009)**: el correo de invitación y la página `/invitacion` entran en esta funcionalidad (ID-FR-028). El dato del idioma de la invitación ya existe (español por defecto).
- **Precios (010)**: los paquetes destacados, los ejemplos de «para qué da» cada paquete, las preguntas frecuentes de `/precios` y de la portada y los controles de orden y paginación de los listados del panel son texto no administrativo (ID-FR-001 y ID-FR-007). Las estadísticas con rangos y gráficas son administración: solo español; las gráficas del panel de usuario se formatean según el idioma.
- **Límite de cargo (008)**: solo añade un error de la API (`CHARGE_LIMIT_EXCEEDED`), cubierto por ID-FR-027.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ver la web en mi idioma (Priority: P1)

Una persona de fuera de España entra en la web y la ve en el idioma de su navegador: portada, precios, fichas de apps, registro, acceso, autorización de una app y panel. Si su idioma no está entre los siete, la ve en inglés. Puede elegir otro en un selector visible en cualquier pantalla y la elección se mantiene.

**Why this priority**: es el objetivo de la petición y la base de todo lo demás.

**Independent Test**: abrir las pantallas públicas, de acceso y del panel con el navegador configurado en cada idioma, y en uno no admitido; cambiar el idioma con el selector y volver a entrar.

**Acceptance Scenarios**:

1. **Given** un navegador en francés sin elección previa, **When** abre la portada, **Then** todo el texto de la pantalla está en francés.
2. **Given** un navegador en japonés, **When** abre cualquier pantalla no administrativa, **Then** la ve en inglés.
3. **Given** un navegador con preferencias «catalán, español, inglés», **When** entra, **Then** la ve en español (el primer idioma admitido de la lista).
4. **Given** una persona que elige alemán en el selector, **When** vuelve otro día en el mismo navegador, **Then** la ve en alemán aunque el navegador esté en otro idioma.
5. **Given** JavaScript desactivado, **When** usa el selector, **Then** el idioma cambia igual.
6. **Given** un navegador en cualquier idioma, **When** el administrador abre una pantalla de administración, **Then** la ve en español.
7. **Given** un error de formulario, **When** se muestra, **Then** el mensaje está en el idioma de la pantalla.

### User Story 2 - Correos en mi idioma (Priority: P2)

Quien se registra en inglés recibe en inglés la verificación, la recuperación de contraseña y los avisos. Puede cambiar el idioma de su cuenta en el perfil.

**Why this priority**: un correo en un idioma que no se entiende impide completar el registro o recuperar la cuenta.

**Independent Test**: registrarse en cada idioma, revisar cada correo generado, cambiar el idioma en el perfil y repetir un envío.

**Acceptance Scenarios**:

1. **Given** un registro hecho con la web en portugués, **When** se envía la verificación, **Then** asunto y cuerpo están en portugués.
2. **Given** una cuenta que cambia su idioma a italiano en el perfil, **When** pide recuperar la contraseña desde un navegador en inglés, **Then** el correo llega en italiano.
3. **Given** una cuenta creada antes de esta funcionalidad, **When** recibe un correo, **Then** llega en español hasta que se cambie.

### User Story 3 - Páginas públicas encontrables y enlazables (Priority: P2)

Cada página pública existe con dirección propia en cada idioma, se puede enviar el enlace y los buscadores conocen las versiones.

**Why this priority**: sin direcciones propias los buscadores solo indexan una versión.

**Independent Test**: abrir cada dirección con prefijo desde un navegador en otro idioma y revisar las referencias entre versiones que publica cada página.

**Acceptance Scenarios**:

1. **Given** un navegador en español, **When** abre `/de/precios`, **Then** ve los precios en alemán.
2. **Given** una página pública, **When** la lee un buscador, **Then** encuentra la referencia a sus siete versiones y a la versión por defecto.
3. **Given** un navegador en francés, **When** abre `/precios` sin elección previa, **Then** llega a `/fr/precios`.
4. **Given** los enlaces que ya usan las apps cliente (acceso y autorización), **When** se abren, **Then** siguen funcionando sin cambios en las apps.

### User Story 4 - Saber cuánto es en mi moneda (Priority: P3)

Junto a cada precio en euros se muestra una cifra aproximada en la moneda de la persona, claramente marcada como orientativa. El cobro sigue siendo en euros.

**Why this priority**: ayuda a decidir, pero la web es plenamente utilizable sin ella.

**Independent Test**: revisar precios, compra y saldo con regiones distintas (Estados Unidos, India, Reino Unido, una sin tipo del BCE) y con los tipos sin actualizar.

**Acceptance Scenarios**:

1. **Given** un navegador en inglés de Estados Unidos, **When** ve un paquete de 10 €, **Then** ve el precio en euros con formato inglés («€10.00») como precio principal y una cifra aproximada en dólares con la fecha del tipo.
2. **Given** una región sin tipo publicado por el BCE, o sin región conocida, **When** ve los precios, **Then** solo ve euros.
3. **Given** tipos con más de 7 días, **When** ve los precios, **Then** solo ve euros.
4. **Given** el paso previo al pago, **When** se muestra, **Then** queda claro que se cargarán euros y que la conversión final la hace su banco.

### User Story 5 - Contenido propio y documentos legales traducidos (Priority: P3)

El administrador escribe en español nombres, descripciones, anuncios y avisos, y puede rellenar los demás idiomas. Los documentos legales se publican en español e inglés.

**Why this priority**: completa la experiencia; mientras no se rellene, la reserva evita huecos.

**Independent Test**: rellenar un anuncio en español e inglés y verlo con la web en los siete idiomas; publicar una versión legal en ambos idiomas y aceptarla desde una cuenta en francés.

**Acceptance Scenarios**:

1. **Given** un anuncio con texto en español e inglés, **When** lo ve una cuenta en alemán, **Then** ve el inglés.
2. **Given** un anuncio solo en español, **When** lo ve una cuenta en hindi, **Then** ve el español.
3. **Given** los términos, **When** los abre alguien con la web en italiano, **Then** ve el inglés con un aviso, en italiano, de que la versión vinculante es la española y con enlace a ella.
4. **Given** una versión legal ya aceptada, **When** se añade su traducción al inglés sin cambiar el español, **Then** no se pide volver a aceptar.

### Edge Cases

- Cabecera de idioma ausente, vacía o mal formada: inglés y sin equivalencia de moneda.
- Variantes regionales (`es-AR`, `pt-BR`, `en-IN`): usan el idioma base; la región solo decide la moneda y el formato.
- Prefijo de un idioma no admitido (`/ja/precios`): página no encontrada, sin redirección a otro sitio.
- Buscadores sin preferencia de idioma: reciben la dirección que piden, sin redirecciones que les impidan ver cada versión.
- Textos más largos (alemán) o más altos (hindi): ningún texto cortado, solapado ni con desplazamiento horizontal de la página a 320 px.
- Falta un texto en un idioma: la construcción falla; nunca se muestra una clave ni un hueco.
- El BCE no responde: se conservan los últimos tipos con su fecha y, pasados 7 días, se ocultan.
- Cambiar de idioma con un formulario a medio rellenar: no se pierde lo escrito sin aviso.

## Requirements _(mandatory)_

### Functional Requirements

**Idioma**

- **ID-FR-001**: Las pantallas no administrativas (incluidas la autorización de apps y la aceptación de invitaciones) DEBEN ofrecerse en `es`, `en`, `fr`, `de`, `it`, `pt` e `hi`, incluidas las de error, los mensajes de validación, los estados vacíos y los textos solo para lectores de pantalla.
- **ID-FR-002**: La administración DEBE mostrarse siempre en español.
- **ID-FR-003**: El idioma DEBE resolverse así: dirección con prefijo (páginas públicas); si no, elección guardada; si no, idioma de la cuenta con sesión iniciada; si no, primer idioma admitido de las preferencias del navegador; si no, inglés.
- **ID-FR-004**: Un selector con el nombre de cada idioma en su propia lengua DEBE estar disponible en todas las pantallas no administrativas y funcionar sin JavaScript. La elección se recuerda en el navegador y, con sesión, en la cuenta.
- **ID-FR-005**: Cada página DEBE declarar su idioma real; un fragmento en otro idioma (nombre de idioma en el selector, contenido de reserva) DEBE marcar el suyo.
- **ID-FR-006**: Fechas, números e importes DEBEN formatearse según el idioma de la pantalla. Los valores de campos, la API, los CSV y los datos guardados no cambian.
- **ID-FR-007**: Ningún texto visible puede quedar escrito en el código ni construirse concatenando fragmentos; los plurales se resuelven según las reglas de cada idioma.
- **ID-FR-008**: Una comprobación automática DEBE fallar si falta un texto no administrativo en alguno de los siete idiomas o si las variables de un texto no coinciden con las del original.
- **ID-FR-009**: DEBE existir un glosario versionado de términos del producto (saldo, créditos, paquete, reserva, etc.) que usen todas las traducciones.

**Direcciones**

- **ID-FR-010**: Las páginas públicas DEBEN tener dirección propia por idioma: sin prefijo para español, con `/en`, `/fr`, `/de`, `/it`, `/pt` y `/hi` para el resto. Son públicas: portada, precios, fichas de apps y los cuatro documentos legales.
- **ID-FR-011**: Una dirección sin prefijo abierta por una persona cuyo idioma resuelto no es español DEBE llevar a la versión de su idioma, sin afectar a buscadores sin preferencia declarada.
- **ID-FR-012**: Cada página pública DEBE publicar las referencias a sus versiones en los demás idiomas y a la versión por defecto (inglés), y el mapa del sitio, si existe, incluirlas.
- **ID-FR-013**: Las direcciones de acceso, autorización, panel y API NO cambian.

**Cuenta y correos**

- **ID-FR-014**: La cuenta DEBE guardar su idioma: el de la pantalla al registrarse, editable en el perfil. Las cuentas existentes empiezan en español y toman el idioma del navegador en su siguiente acceso; una elección hecha en el perfil no se sobrescribe.
- **ID-FR-027**: Los mensajes de error de la API DEBEN devolverse en el idioma que pida la app cliente o, si no lo pide y hay sesión, en el de la cuenta; si el idioma no está admitido, en inglés, y si no hay ninguna indicación, en español como hasta ahora. Los códigos de error no cambian.
- **ID-FR-015**: Todos los correos a usuarios DEBEN enviarse en el idioma de la cuenta (versión en texto y en HTML). Los correos dirigidos al administrador siguen en español.
- **ID-FR-016**: La exportación y el borrado de datos DEBEN incluir el idioma y la moneda elegida.
- **ID-FR-028**: Al invitar, el administrador DEBE poder elegir el idioma entre los admitidos (español propuesto). El correo de invitación y sus reenvíos salen en ese idioma y la cuenta creada al aceptar nace con él; la página de aceptación sigue las reglas de idioma de las pantallas no administrativas. El mensaje personal no se traduce (IN-FR-011 de la spec 009).
- **ID-FR-029**: Los idiomas DEBEN poder activarse de forma progresiva: un idioma sin activar no se ofrece, no tiene direcciones propias y no se asigna a nadie. Solo se activa cuando tiene todos sus textos (ID-FR-008).

**Equivalencia de moneda**

- **ID-FR-017**: El precio en euros DEBE seguir siendo el principal y el único que se cobra, se factura y se registra. La equivalencia es siempre secundaria, con marca de aproximación, nota de que es orientativa y fecha del tipo.
- **ID-FR-018**: La moneda DEBE deducirse de la región de las preferencias del navegador y poder cambiarse o desactivarse; con región euro o desconocida no hay equivalencia. La elección funciona sin JavaScript y se recuerda.
- **ID-FR-019**: Los tipos DEBEN obtenerse del Banco Central Europeo una vez al día, desde el servidor, sin enviar ningún dato de las personas. Con tipos de más de 7 días o moneda sin tipo, no se muestra equivalencia.
- **ID-FR-020**: La equivalencia se muestra en precios, fichas de apps con precio, compra y saldo en euros. No aparece en correos, movimientos, facturas ni administración.

**Contenido y legales**

- **ID-FR-021**: Todo contenido escrito en administración que vea una persona usuaria (nombres y descripciones de apps y operaciones, paquetes, anuncios y avisos) DEBE admitir un valor por idioma, obligatorio solo en español, con reserva inglés y después español.
- **ID-FR-022**: Los documentos legales DEBEN existir en español e inglés bajo la misma versión; el resto de idiomas muestra el inglés con el aviso de que prevalece el español y un enlace a él. El inglés lo publica el propietario; mientras una versión no tenga inglés publicado, se muestra el español con ese aviso.
- **ID-FR-023**: La aceptación DEBE registrar qué idioma del documento se mostró. Añadir o corregir una traducción no obliga a volver a aceptar.
- **ID-FR-024**: La política de cookies DEBE recoger las preferencias de idioma y moneda.

**Presentación**

- **ID-FR-025**: La tipografía DEBE cubrir devanagari con fuentes propias, sin servicios externos, y sin descargarlas en los demás idiomas.
- **ID-FR-026**: Todas las pantallas DEBEN seguir cumpliendo accesibilidad AA, funcionar sin JavaScript y no desbordarse a 320 px en los siete idiomas.

### Key Entities _(include if feature involves data)_

- **Preferencia de idioma y moneda**: elección guardada en el navegador y, con sesión, en la cuenta.
- **Texto traducible de administración**: un valor por idioma para cada campo visible al usuario; español obligatorio.
- **Versión legal**: mismo número de versión con texto en español (vinculante) e inglés; la aceptación recuerda el idioma mostrado.
- **Tipo de cambio**: moneda, valor respecto al euro, fecha de publicación del BCE.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: El 100 % de los textos no administrativos existe en los siete idiomas; cero claves o textos en otro idioma visibles al recorrer todas las pantallas (salvo la reserva prevista de contenido y legales).
- **SC-002**: Una persona puede registrarse, verificar su cuenta y comprar un paquete sin ver español usando cualquiera de los otros seis idiomas, con el contenido de administración rellenado en ese idioma o en inglés.
- **SC-003**: Cambiar de idioma requiere como máximo dos acciones desde cualquier pantalla no administrativa.
- **SC-004**: Cero pantallas con desplazamiento horizontal o texto cortado a 320 px en los siete idiomas.
- **SC-005**: Las apps cliente actuales funcionan sin ningún cambio.
- **SC-006**: La equivalencia mostrada usa un tipo con 7 días de antigüedad como máximo en el 100 % de los casos.

## Assumptions

Decididos al redactar; el propietario puede cambiarlos.

- **API**: solo se traducen los mensajes de error (ID-FR-027); códigos y contrato no cambian, y Secretario no necesita cambios hasta que quiera pedir otro idioma. Traducir Secretario queda fuera.
- **Apps descargables**: traducir Secretario u otras apps queda fuera.
- **Precios**: no hay precios distintos por país, ni cambios en IVA, facturación o métodos de pago. Que la web esté en otros idiomas no amplía a qué países se vende.
- **Facturas**: se mantienen como hoy.
- **Portugués**: una sola variante, neutra con base europea.
- **Portugués, francés, alemán, italiano e hindi**: tratamiento cercano y coherente con el español actual, fijado en el glosario.
- **Ningún idioma de derecha a izquierda** en esta versión.
- **Contenido ya existente**: queda solo en español hasta que se rellenen otros idiomas; la implementación incluye rellenar el inglés de lo que ya esté publicado.
- **Documentos legales**: el inglés parte de la versión española vigente.
- **Contenido de la API**: fuera de los errores, lo que la API devuelve a las apps (anuncios, nombres de operaciones y voces) sigue en español; las traducciones de contenido se ven en la web.
- **Fichero de apps (spec 005)**: el formato de importación y exportación no cambia y no incluye traducciones.
- **CSV y facturas**: los CSV descargables (cabeceras incluidas) y las facturas se mantienen como hoy.
- **Enlaces de Secretario**: la autorización en el navegador usa el idioma del navegador, como el resto del acceso.
- **Calidad de traducción**: sin revisión de hablantes nativos (decisión 10); el informe de cierre la dará como no verificada.

## Enmiendas aplicadas antes de planificar (2026-12-24)

- `Historias.md`: sección 5.22 con los BE-FR-117 a 126 y ajustes de 1.3, 4.1, 4.3, BE-FR-58, 16.5 y 16.7.
- Constitución 3.5.0 (`/speckit-constitution`): texto visible multiidioma, formatos por idioma, orden de `handle` y versiones de Paraglide.
- `ARCHITECTURE.md` y ADR 0016: textos por idioma, direcciones con prefijo, contenido traducible y dueño de los tipos de cambio orientativos (`pricing`).
- La copia del contrato que usa Secretario (`Historias.md` 7) no cambia de forma: solo el idioma de `message`.

## Dudas resueltas

- **ID-Q1 · Inglés legal sin revisión de abogado** (propietario, 2026-12-22): el inglés se publica tal como se traduzca, con el aviso de que prevalece el español, junto al resto de la web. Cuando un abogado revise los documentos en español, revisará también la versión inglesa.
- **Errores de la API** (propietario, 2026-12-22): se responden en el idioma pedido o en el de la cuenta.
- **Cuentas existentes** (propietario, 2026-12-22): toman el idioma del navegador en su siguiente acceso.
