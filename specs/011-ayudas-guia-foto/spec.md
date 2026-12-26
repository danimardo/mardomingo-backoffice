# Feature Specification: Ayudas por campo, primeros pasos y foto de perfil

**Feature Branch**: `011-ayudas-guia-foto`
**Created**: 2026-12-24
**Status**: Aprobada
**Aprobación del propietario (2026-12-25)**: decisiones D1 a D9, constitución 3.6.0, ADR 0017 (dependencia `sharp`) y cambios del
contrato visual. La foto puede integrarse antes de publicar la política de privacidad; publicarla es requisito previo al despliegue.
**Input**: tres mejoras de la web acordadas con el propietario: un «?» de ayuda en todos los campos (administración primero) y en las
tarjetas del panel de usuario; una tarjeta de primeros pasos en el resumen del panel; y foto de perfil con recorte circular o iniciales.
**Requisitos**: BE-FR-127 a 131 (`Historias.md` 5.23). Modifica BE-FR-07, BE-FR-08 y BE-FR-49.
**Orden**: se implementa **después de la spec 007** (idiomas), cuyos textos, selector y comprobación de textos reutiliza.

## Decisiones del propietario

1. Ayuda «?» en **todos los campos** de la web, **administración primero**. Se abre al pulsar y se cierra al pulsar fuera o con
   Escape. Funciona en móvil, con teclado y sin JavaScript.
2. Contenido: para qué sirve, ejemplo y formato, consecuencias y valor recomendado (solo si hay un defecto o un criterio claro).
3. Línea de ayuda visible solo donde sin ella es fácil equivocarse.
4. Cifras, columnas, secciones y botones llevan ayuda solo si su nombre no se entiende solo.
5. Además, un «?» abajo a la derecha de **cada tarjeta del panel de usuario**.
6. Los textos para el usuario final no hablan de márgenes, costes ni proveedores.
7. Lo que no se pueda deducir del código se marca.
8. Una prueba falla si un campo nuevo no tiene ayuda. No cambian las validaciones ni los nombres de los campos.
9. Administración solo en español; los textos de usuario final, en los idiomas de la spec 007.
10. Tarjeta de primeros pasos: se puede cerrar y desaparece al completarse. Pasos: descargar la app, iniciar sesión en ella, hacer
    la primera operación y comprar créditos.
11. Foto de perfil: subir una imagen con recorte circular, o iniciales; la ven su dueño y el administrador; se borra con la cuenta.
12. El administrador puede quitar la foto de una persona (no subir ni poner otra), con confirmación y auditoría.

## Decisiones tomadas al especificar (el propietario no estaba; todas reversibles)

| #   | Decisión                                                                                                                                                                                                                                                                                                                                                                                      | Motivo                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| D1  | «Campo» es todo control visible en el que la persona escribe, elige o marca (texto, contraseña, lista, área de texto, casilla, grupo de opciones o de casillas, fichero). Quedan fuera los ocultos y el selector de tema (son botones que se entienden solos). La lista de exclusiones es cerrada y está en el registro de ayudas.                                                            | Cumple «todos los campos» sin ayudas vacías                  |
| D2  | Lo no deducible no se enseña: se omite esa parte de la ayuda y queda marcado en el inventario para que el propietario la complete.                                                                                                                                                                                                                                                            | Nunca inventar ni mostrar «pendiente» a un usuario           |
| D3  | El paso «descargar la app» **no se puede saber** (la descarga va directa al sitio de publicación y solo hay recuentos diarios). Se marca al detectar el inicio de sesión desde una app. No se añade seguimiento de clics.                                                                                                                                                                     | Un clic no demuestra la descarga; no se recogen datos nuevos |
| D4  | Si la compra no está disponible para la cuenta, el paso 4 lo dice y sigue pendiente; la tarjeta se puede cerrar.                                                                                                                                                                                                                                                                              | Evita que la tarjeta reaparezca cuando se abran las compras  |
| D5  | Cerrar la tarjeta es definitivo y vale para todos los dispositivos.                                                                                                                                                                                                                                                                                                                           | Lo esperable de «cerrar»                                     |
| D6  | Las iniciales salen del email (la cuenta no pide nombre).                                                                                                                                                                                                                                                                                                                                     | Único dato siempre presente                                  |
| D7  | Sin JavaScript se recorta el centro de la imagen y se dice antes de subirla.                                                                                                                                                                                                                                                                                                                  | Sigue siendo usable sin excepción nueva                      |
| D8  | La foto se ve en el perfil, en el menú de cuenta de su dueño y en la ficha de la cuenta en administración. No en listados, correos, API ni exportaciones contables.                                                                                                                                                                                                                           | Mínima exposición                                            |
| D9  | El administrador ve la foto y **puede quitarla** (no subir ni poner otra), desde la ficha, con confirmación, motivo obligatorio y auditoría; la persona vuelve a las iniciales y ve en su perfil un aviso (sin correo y sin el motivo) hasta que sube otra foto. **Decidido por el propietario (2026-12-24 y 25)**; el motivo obligatorio sigue la regla de las demás acciones sobre cuentas. | Poder retirar una imagen inapropiada                         |

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ayuda en los campos de administración (Priority: P1)

El administrador rellena parámetros con unidades y consecuencias poco evidentes y necesita saber, sin salir de la pantalla, para qué
sirve cada uno, en qué formato se escribe y qué pasa al guardarlo.

**Why this priority**: es donde un error cuesta dinero o acceso.

**Independent Test**: recorrer las pantallas de administración y abrir la ayuda de cada campo, con ratón, con teclado, en móvil y sin
JavaScript.

**Acceptance Scenarios**:

1. **Given** un campo de administración, **When** se pulsa su «?», **Then** se muestra su ayuda y lo escrito en el formulario no cambia.
2. **Given** una ayuda abierta, **When** se pulsa fuera o Escape, **Then** se cierra y el foco queda en su «?» o donde se pulsó.
3. **Given** el navegador sin JavaScript, **When** se pulsa el «?», **Then** se abre y se cierra igual.
4. **Given** un campo con unidad poco habitual (microcréditos, milisegundos, partes por millón), **When** se ve el formulario,
   **Then** hay además una línea visible con la unidad y un ejemplo.

### User Story 2 - Ayuda para el usuario en su idioma (Priority: P2)

Quien se registra, compra o gestiona su cuenta entiende cada campo y cada tarjeta en su idioma.

**Independent Test**: en dos idiomas, recorrer acceso, registro, invitación y panel y abrir las ayudas.

**Acceptance Scenarios**:

1. **Given** la web en inglés, **When** se abre una ayuda, **Then** su contenido y el nombre del botón están en inglés.
2. **Given** una tarjeta del panel, **When** se pulsa el «?» de su esquina inferior derecha, **Then** se explica qué muestra y qué se
   puede hacer en ella.
3. **Given** cualquier ayuda de usuario final, **Then** no menciona márgenes, costes, proveedores ni modelos.

### User Story 3 - Primeros pasos (Priority: P3)

Una cuenta nueva ve en su resumen qué le falta para sacar partido a la app.

**Independent Test**: con una cuenta recién verificada, iniciar sesión desde una app, hacer una operación y comprar, comprobando el
estado tras cada paso.

**Acceptance Scenarios**:

1. **Given** una cuenta sin actividad, **When** abre `/panel`, **Then** ve cuatro pasos pendientes, cada uno con su acción.
2. **Given** que ha iniciado sesión desde una app, **Then** «descargar» e «iniciar sesión» figuran como hechos.
3. **Given** los cuatro pasos hechos, **Then** la tarjeta no aparece, hoy ni más adelante.
4. **Given** la tarjeta visible, **When** se cierra, **Then** no vuelve a aparecer en ningún dispositivo, también sin JavaScript.

### User Story 4 - Foto de perfil (Priority: P4)

La persona pone su foto recortada en círculo, la cambia o la quita; sin foto ve sus iniciales.

**Independent Test**: subir una imagen con datos de ubicación y orientación, comprobar el resultado, la ficha de administración, la
exportación y el borrado de la cuenta.

**Acceptance Scenarios**:

1. **Given** JavaScript activo y una imagen válida, **When** la encuadra y guarda, **Then** se ve ese encuadre en círculo.
2. **Given** sin JavaScript, **When** sube una imagen, **Then** se guarda el recorte central y ya se le había avisado.
3. **Given** un fichero no admitido, demasiado grande o dañado, **Then** se explica el motivo y la foto anterior se conserva.
4. **Given** una foto con ubicación y modelo de cámara, **Then** la imagen guardada no contiene ningún dato adicional y está derecha.
5. **Given** una cuenta borrada, **Then** la foto deja de existir en ese mismo acto.
6. **Given** la ficha de una cuenta con foto, **When** el administrador la quita con motivo y confirmación, **Then** la cuenta muestra las
   iniciales, queda la entrada de auditoría y la persona puede subir otra.
   En su perfil ve que la foto se retiró y que puede subir otra, sin el motivo y sin recibir correo; al subirla, el aviso desaparece.
7. **Given** otra persona o nadie con sesión, **When** pide la dirección de una foto, **Then** no la obtiene.

### Edge Cases

- Campo repetido en muchas filas (motivo, confirmación): cada aparición abre su propia ayuda, sin identificadores duplicados.
- Campos generados (un parámetro por fila, operaciones de un fichero importado): la ayuda sale del parámetro o del tipo de campo.
- Campo desactivado o dentro de una fila plegada: el «?» sigue pudiéndose pulsar al desplegarla.
- Ayuda larga en 320 px y con zoom al 200 %: se desplaza dentro de su panel.
- Primera operación fallida o cancelada sin cobro: no marca el paso 3.
- Créditos de bienvenida, de regalo o ajustes: no marcan el paso 4. Una compra reembolsada sí cuenta como hecha.
- Compra simulada de una cuenta de pruebas: cuenta como compra.
- Imagen muy pequeña, apaisada, con transparencia o animada (solo el primer fotograma).
- Dos subidas seguidas: queda la última; demasiadas en una hora: se rechazan con el tiempo de espera.

## Requirements _(mandatory)_

### Ayudas (BE-FR-127, BE-FR-128)

- **AY-FR-001**: Todo campo de la web (D1) DEBE tener un botón «?» asociado, con nombre accesible «Ayuda sobre {nombre del campo}» y
  objetivo táctil de 44 × 44 px, fuera de la etiqueta del campo.
- **AY-FR-002**: La ayuda DEBE abrirse al pulsar (ratón, dedo, Enter o Espacio), cerrarse al pulsar fuera, con Escape o con su botón de
  cerrar, y haber como máximo una abierta. Todo ello sin JavaScript. Abrirla no envía el formulario ni borra lo escrito.
- **AY-FR-003**: Cada ayuda DEBE decir para qué sirve el campo; si admite texto libre, un ejemplo y el formato; si guardar tiene efectos
  fuera de la pantalla, las consecuencias; y el valor recomendado **solo** cuando el producto tiene un valor por defecto o un criterio
  claro.
- **AY-FR-004**: Una línea de ayuda visible DEBE existir solo cuando hay unidad no evidente, formato estricto o efecto irreversible. No
  sustituye al «?».
- **AY-FR-005**: Cifras, columnas, secciones y botones llevan ayuda solo si su nombre no se entiende solo; la lista de los que la llevan
  está en el inventario.
- **AY-FR-006**: Cada tarjeta del panel de usuario DEBE tener un «?» abajo a la derecha que explique qué muestra y qué permite.
- **AY-FR-007**: Los textos de usuario final NO DEBEN hablar de márgenes, costes, proveedores ni modelos.
- **AY-FR-008**: Los textos de administración van solo en español; los de usuario final, en todos los idiomas activos de la spec 007,
  comprobados por la misma verificación.
- **AY-FR-009**: Un inventario DEBE recoger cada campo con las partes de su ayuda y marcar lo que no se pueda deducir del código; esas
  partes no se muestran (D2).
- **AY-FR-010**: Una prueba automática DEBE fallar si un campo no tiene ayuda, si apunta a una ayuda inexistente o si sobra alguna.
- **AY-FR-011**: No cambian validaciones, nombres de campos, valores enviados ni acciones.

### Primeros pasos (BE-FR-129)

- **PP-FR-001**: El resumen del panel DEBE mostrar una tarjeta con cuatro pasos en este orden, cada uno como «hecho» o «pendiente» (con
  texto, no solo color) y con su acción: descargar la app, iniciar sesión en ella, hacer la primera operación y comprar créditos.
- **PP-FR-002**: Cada paso se marca con un dato existente:

| Paso                   | Se marca hecho cuando                                                        | Limitación                                        |
| ---------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------- |
| Descargar la app       | La cuenta ha iniciado sesión desde alguna app                                | **No se puede saber la descarga**; se deduce (D3) |
| Iniciar sesión en ella | La cuenta ha iniciado sesión desde alguna app (el acceso a la web no cuenta) | —                                                 |
| Primera operación      | Existe al menos un consumo de créditos en sus movimientos                    | Una operación sin cobro no cuenta                 |
| Comprar créditos       | La cuenta tiene al menos una compra completada                               | Regalos, bienvenida y ajustes no cuentan          |

- **PP-FR-003**: La tarjeta NO se muestra con los cuatro pasos hechos ni después de cerrarla (definitivo, D5). Cerrarla funciona sin
  JavaScript.
- **PP-FR-004**: Se muestra también a las cuentas anteriores que no tengan los cuatro pasos. No sustituye a la página de bienvenida.
- **PP-FR-005**: Sin enlace de descarga o sin compra disponible, el paso lo dice en lugar de ofrecer una acción que no funciona (D4).
- **PP-FR-006**: No se recoge ningún dato nuevo salvo el instante en que se cerró la tarjeta, que se exporta y se borra con la cuenta.

### Foto de perfil (BE-FR-130, BE-FR-131)

- **FP-FR-001**: Una cuenta verificada DEBE poder subir, sustituir y quitar su foto desde el perfil. Quitarla pide confirmación.
- **FP-FR-002**: Se admiten JPEG, PNG y WebP de hasta 8 MB, de al menos 64 px por lado y como máximo 24 megapíxeles (decisión del propietario, 2026-12-26; antes 40). El tipo se
  comprueba por el contenido, no por el nombre.
- **FP-FR-013**: Con JavaScript, una imagen de más de 24 megapíxeles (las de 48 o 50 de los móviles) DEBE reducirse en el navegador
  antes de subirla y aceptarse, derecha y con el encuadre elegido, sin pasar de 8 MB; se avisa de que se ha reducido. El servidor
  mantiene su límite y sigue generando la imagen guardada. Sin JavaScript, o si el navegador no puede reducirla, se muestra el aviso
  de dimensiones (decisión del propietario, 2026-12-26).
- **FP-FR-003**: Se guarda **solo** una imagen cuadrada de 256 × 256 generada de nuevo por el servidor, orientada correctamente y sin
  metadatos. El fichero original no se conserva.
- **FP-FR-004**: Con JavaScript, la persona elige el encuadre circular (mover y acercar, también con teclado); sin JavaScript se usa el
  centro y se avisa antes de subir.
- **FP-FR-005**: Sin foto se muestran las iniciales (D6). La imagen o las iniciales tienen texto alternativo.
- **FP-FR-006**: Solo la obtienen su dueño con sesión y el administrador; para cualquier otro, no existe.
- **FP-FR-011**: El administrador DEBE poder quitar (nunca subir ni sustituir) la foto desde la ficha de la cuenta, con confirmación y
  motivo, en un paso que funciona sin JavaScript. La acción queda en la auditoría sin la imagen, y la persona vuelve a las iniciales.
- **FP-FR-012**: Tras una retirada por el administrador, el perfil DEBE avisar a la persona de que la foto se retiró y de que puede
  subir otra, sin mostrar el motivo y sin enviar correo. El aviso desaparece al subir una foto nueva. La fecha de la retirada se
  exporta y se borra con la cuenta.
- **FP-FR-007**: Borrar la cuenta (a petición o por inactividad) DEBE borrar la foto en la misma operación. Las copias de seguridad la
  conservan como máximo 30 días.
- **FP-FR-008**: La exportación de datos DEBE incluir la foto guardada y su fecha.
- **FP-FR-009**: Como máximo 10 subidas por cuenta y hora. Subir y quitar quedan en el registro técnico sin la imagen ni datos
  personales.
- **FP-FR-010**: DEBE existir un borrador del cambio de la política de privacidad, en español e inglés, que publica el propietario antes
  de que la función llegue a producción.

### Key Entities

- **Ayuda**: identificador, textos (para qué, ejemplo, consecuencias, recomendado) y ámbito (administración o usuario). Vive con los
  textos de la aplicación, no en la base de datos.
- **Primeros pasos**: estado derivado de datos existentes más el instante de cierre de la cuenta.
- **Foto de perfil**: como máximo una por cuenta: imagen cuadrada, fecha de actualización.

## Success Criteria _(mandatory)_

- **SC-001**: El 100 % de los campos del inventario tiene ayuda, y añadir uno sin ella hace fallar la comprobación.
- **SC-002**: Todas las ayudas se abren y se cierran con teclado y sin JavaScript, sin desbordar a 320 px.
- **SC-003**: Ningún texto de usuario final nuevo menciona márgenes, costes ni proveedores, y todos están en todos los idiomas activos.
- **SC-004**: Tras cada paso completado, la tarjeta lo refleja en la siguiente visita.
- **SC-005**: Ninguna foto guardada contiene metadatos; ninguna petición ajena obtiene una foto.
- **SC-006**: Tras borrar una cuenta, la base no contiene su foto.

## Assumptions

- La spec 007 está integrada (como mínimo hasta los idiomas que se vayan a traducir); la ayuda se escribe en los activos.
- Los navegadores admitidos tienen ventanas emergentes nativas; en uno muy antiguo la ayuda se vería desplegada, sin perder función.
- Los cambios de contenido del contrato visual (`docs/ui/arquitectura-visual.md`) y la enmienda de la constitución requieren la
  aprobación del propietario al integrar.
- Fuera de alcance: foto en las apps de escritorio o en la API, edición de ayudas desde administración, ayudas en los correos.
