# Feature Specification: Inicio de sesión y registro de apps de escritorio mediante el navegador

**Feature Branch**: `003-login-navegador-secretario`
**Created**: 2026-12-20
**Status**: Draft
**Input**: Petición del desarrollador de Secretario AI (app de escritorio, Tauri 2, Windows y Linux): que la persona pulse «Crear cuenta» o «Iniciar sesión» en la app, complete el proceso en su navegador habitual y regrese a la app con la sesión iniciada. Mecanismo elegido por el propietario (2026-12-20): código de autorización con PKCE y retorno por la propia máquina (loopback), RFC 7636 y RFC 8252. Spec independiente de la 002.

## Decisiones del propietario (2026-12-20)

1. Mecanismo: **Authorization Code + PKCE con retorno por loopback** (`http://127.0.0.1:puerto` o `[::1]`). Quedan fuera el flujo de dispositivo y los esquemas de URL propios.
2. Es una spec nueva (003), separada de LexVox (002), con su plan, tareas y revisión.
3. El inicio de sesión actual con email y contraseña desde la app (`POST /auth/login`) **se mantiene** sin cambios.

## Clarifications

### Session 2026-12-20

Sin consulta al propietario (instrucción): cada duda se resuelve con el valor conservador. Cada respuesta queda aplicada en los requisitos y en «Assumptions».

- Q: ¿El token viaja en la redirección al retorno local? → A: **No**. Solo viajan el código y el `state`; el token se entrega únicamente en la respuesta del canje (OA-FR-06, OA-FR-07).
- Q: ¿El canje exige las cabeceras de app y equipo como el inicio de sesión actual? → A: **Sí**: `X-App-Id`, `X-App-Version` y `X-Device-Name` (si falta el nombre, se usa el de la solicitud, recortado y sin verificar). La app del canje debe coincidir con la de la solicitud (OA-FR-07, OA-FR-09).
- Q: ¿Límites numéricos de fuerza bruta? → A: como punto de partida, **20 solicitudes de autorización por minuto y por IP** y **10 canjes fallidos cada 15 minutos por IP y app**; ajustables por configuración; superado el límite, `429` con `Retry-After` (OA-FR-12).
- Q: ¿Cuánto se conservan las solicitudes y códigos? → A: se purgan a las **24 horas** de su creación, usados o no; solo se guardan resúmenes (OA-FR-13).
- Q: ¿Cómo se protege la confirmación frente a falsificación de petición? → A: la acción «Permitir» es un formulario con la protección contra falsificación de peticiones entre sitios que ya usa la web (comprobación de origen), y solo vale para la solicitud identificada por su identificador opaco (OA-FR-05).
- Q: ¿Se admite más de un camino de retorno por app? → A: **No**, uno por app (por defecto `/callback`); cambiarlo exige acción del administrador (OA-FR-03).
- Q: ¿El canje es idempotente? → A: **No**: cada código se consume una sola vez; un segundo canje falla y revoca lo emitido (OA-FR-08).
- Q: ¿Puede una cuenta bloqueada o con la app en mantenimiento autorizar? → A: no se emite código; con mantenimiento global se muestra el aviso y no se bloquea la confirmación solo por eso, igual que el inicio de sesión actual permite entrar en mantenimiento (OA-FR-10, OA-FR-14).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Iniciar sesión desde la app usando el navegador (Priority: P1)

Una persona con cuenta en Cuenta Mardomingo pulsa «Iniciar sesión» en Secretario AI. Se abre su navegador habitual en una página de Cuenta Mardomingo que dice qué app pide acceso y desde qué equipo. Entra con su email y contraseña (o ya tenía sesión web), confirma «Permitir» y el navegador vuelve a la app, que queda con la sesión iniciada. La app nunca ve la contraseña.

**Why this priority**: es el valor central pedido: una experiencia sencilla sin teclear credenciales dentro de la app, y el cimiento de las demás historias.

**Independent Test**: con un cliente de prueba que simula una app de escritorio (genera el verificador, abre la autorización, escucha en un puerto local y canjea el código), se obtiene un token válido para `GET /me` ligado a la app y al equipo.

**Acceptance Scenarios**:

1. **Given** una app de escritorio que inicia la autorización con su desafío PKCE, un `state` y un retorno local válido, **When** la persona entra y pulsa «Permitir», **Then** el navegador vuelve al retorno local con un código de un solo uso y el `state` original, y la app lo canjea por un token de sesión.
2. **Given** una persona sin sesión web, **When** abre la página de autorización, **Then** se le pide entrar (o crear cuenta) y, al terminar, se continúa la autorización sin repetir pasos.
3. **Given** un canje correcto, **When** se consulta `GET /me` con el token, **Then** responde con el saldo y la cuenta, igual que con un token del inicio de sesión actual.
4. **Given** una cuenta que ya existe para otra app, **When** autoriza a esta app, **Then** entra con el mismo saldo y cuenta.

---

### User Story 2 - Crear cuenta desde la app (Priority: P1)

Una persona nueva pulsa «Crear cuenta» en la app. El navegador abre el registro de Cuenta Mardomingo con la app de origen, completa el registro (captcha, aceptación de documentos, verificación del email) y, una vez verificada la cuenta, vuelve a pulsar «Iniciar sesión» en la app para completar la autorización.

**Why this priority**: sin esto quien no tiene cuenta no puede empezar desde la app; es la segunda mitad del recorrido pedido.

**Independent Test**: desde un cliente de prueba, abrir la autorización con la intención «registro», completar el alta con el simulador de captcha y email, verificar el email y terminar con una autorización normal.

**Acceptance Scenarios**:

1. **Given** la intención de registro, **When** se abre la página de autorización, **Then** se muestra el registro de Cuenta Mardomingo con la marca y los pasos de la app de origen, sin pedir que repita datos al volver.
2. **Given** una cuenta recién registrada sin verificar, **When** intenta autorizar a la app, **Then** no se emite código y se le indica que verifique su email.
3. **Given** el registro correcto y el email verificado, **When** vuelve a iniciar sesión desde la app, **Then** completa el flujo de la historia 1 con la cuenta nueva.

---

### User Story 3 - Aprovechar la sesión web y confirmar con claridad (Priority: P2)

Quien ya tiene sesión abierta en el navegador no vuelve a teclear la contraseña, pero **siempre confirma** el permiso: ve el nombre de la app, el nombre del equipo (como dato sin verificar) y qué se va a conceder, y puede cancelar.

**Why this priority**: mejora mucho la experiencia sin reducir la seguridad: la confirmación explícita impide que una página maliciosa conceda sesiones en silencio.

**Independent Test**: con una sesión web abierta, abrir una autorización válida y comprobar que aparece la confirmación; sin pulsar «Permitir» no se emite código.

**Acceptance Scenarios**:

1. **Given** una sesión web existente, **When** se abre una autorización válida, **Then** se muestra la confirmación con la app y el equipo, sin pedir la contraseña.
2. **Given** esa confirmación, **When** la persona pulsa «Cancelar», **Then** el navegador vuelve a la app con el error de acceso denegado y el mismo `state`.
3. **Given** un nombre de equipo con caracteres especiales o muy largo, **When** se muestra, **Then** se presenta escapado y recortado.

---

### User Story 4 - Rechazar autorizaciones inválidas o atacadas (Priority: P2)

El sistema solo concede sesiones a retornos locales exactos y válidos, con código de vida corta y un solo uso, y detecta intentos de interceptación, repetición o fuerza bruta.

**Why this priority**: es la garantía de seguridad que hace aceptable la funcionalidad; sin ella no se publica.

**Independent Test**: una batería de peticiones inválidas (retorno no local, puerto privilegiado, camino distinto, falta de desafío, método de desafío débil, `state` ausente, verificador incorrecto, código repetido o caducado) debe ser rechazada sin emitir token.

**Acceptance Scenarios**:

1. **Given** un retorno que no es exactamente loopback con el camino registrado de la app, **When** se inicia la autorización, **Then** se rechaza sin redirigir a ese destino.
2. **Given** un código ya canjeado, **When** se canjea de nuevo, **Then** falla y los tokens emitidos con él quedan revocados.
3. **Given** un verificador PKCE que no corresponde al desafío, **When** se canjea, **Then** falla y el código se invalida.
4. **Given** un código con más de su vida corta, **When** se canjea, **Then** falla.
5. **Given** demasiados canjes fallidos desde la misma IP o app, **When** se sigue intentando, **Then** se limita con `Retry-After`.

---

### User Story 5 - Cerrar y recuperar sesiones (Priority: P3)

La persona puede cerrar la sesión de la app (con `POST /auth/logout`) y verla y revocarla desde su panel con el nombre del equipo, como cualquier otra sesión. Si la sesión de la app caduca o se revoca, la app lo detecta y vuelve a pedir el inicio de sesión por navegador.

**Why this priority**: completa el ciclo de vida y reutiliza lo que ya existe; no bloquea la entrega inicial.

**Independent Test**: tras obtener un token por navegador, cerrar sesión desde el panel y comprobar que la siguiente llamada devuelve `UNAUTHENTICATED`.

**Acceptance Scenarios**:

1. **Given** una sesión creada por el navegador, **When** la persona la cierra desde el panel, **Then** el token deja de valer y la siguiente petición devuelve `UNAUTHENTICATED`.
2. **Given** un token con 30 días sin uso, **When** se usa, **Then** caduca como cualquier sesión y la app debe volver a autorizar.
3. **Given** una cuenta bloqueada o cuya contraseña se cambia, **When** se aplica la regla existente de revocación, **Then** las sesiones creadas por navegador se revocan igual.

---

### Edge Cases

- El navegador vuelve pero la app ya no escucha (cerrada): el código caduca sin uso; la persona puede reintentar.
- Dos autorizaciones simultáneas de la misma app: cada una con su `state`, su desafío y su código; no se mezclan.
- La persona cierra la pestaña a mitad: no se emite nada; la solicitud caduca.
- Cuenta bloqueada o app deshabilitada: no se emite código, mensaje claro, sin revelar detalles.
- Documentos legales pendientes de aceptar: se ofrece aceptarlos en la propia página de autorización antes de confirmar, como hoy exige el sistema.
- Autorización iniciada desde un navegador sin cookies: se explica que necesita cookies para entrar.
- Puerto de retorno ocupado o cambiado entre la solicitud y el retorno: el destino no coincide y se rechaza (el puerto se fija en la solicitud).
- Navegador sin JavaScript: la página de autorización funciona sin él (la confirmación es un formulario).

## Requirements _(mandatory)_

### Functional Requirements

- **OA-FR-01**: una app registrada como cliente de escritorio puede iniciar una autorización indicando su identificador, un retorno local, un `state`, un desafío PKCE con método S256 y, opcionalmente, la intención («iniciar sesión» o «registro») y el nombre del equipo.
- **OA-FR-02**: la autorización solo se acepta si la app tiene activado el inicio de sesión por navegador (ajuste por app, desactivado por defecto) y no está deshabilitada.
- **OA-FR-03**: el retorno debe coincidir exactamente con el esquema `http`, un anfitrión loopback (`127.0.0.1` o `[::1]`), un puerto de 1024 a 65535 y el camino registrado para la app; no se admiten comodines, `localhost`, consultas ni fragmentos. Un retorno inválido nunca recibe redirección: se muestra un error en la propia página.
- **OA-FR-04**: se exige `state` y desafío PKCE con S256; `plain` y la ausencia de desafío se rechazan.
- **OA-FR-05**: la página de autorización pide entrar o crear cuenta si no hay sesión web, aprovecha la sesión existente si la hay y **siempre** muestra una confirmación explícita con el nombre de la app, el nombre del equipo (marcado como no verificado) y la acción permitida.
- **OA-FR-06**: tras «Permitir» se emite un código de un solo uso, de vida muy corta y ligado a la app, la cuenta, el desafío y el retorno; se redirige al retorno con el código y el `state`. «Cancelar» redirige con `access_denied` y el mismo `state`.
- **OA-FR-07**: el canje del código exige el verificador PKCE correcto y el mismo retorno, no requiere secreto de cliente y devuelve el mismo tipo de token que el inicio de sesión actual (ligado a la app, con caducidad deslizante de 30 días) y los documentos pendientes de aceptar.
- **OA-FR-08**: un código usado dos veces, caducado o con verificador incorrecto falla y se invalida; el reuso revoca además las sesiones emitidas con ese código.
- **OA-FR-09**: la sesión emitida registra la versión de la app y el nombre del equipo (como hoy) y aparece en el panel de sesiones de la persona, que puede cerrarla; el cierre desde la app usa `POST /auth/logout`.
- **OA-FR-10**: la cuenta sin verificar o bloqueada no obtiene código; los documentos legales pendientes se ofrecen aceptar en la propia página antes de la confirmación.
- **OA-FR-11**: el registro iniciado desde la app muestra la marca y los pasos de esa app, aplica el captcha y las reglas de registro existentes, y no completa la autorización hasta que la cuenta esté verificada; la persona vuelve a la app y reinicia el inicio de sesión.
- **OA-FR-12**: límites por IP y por app para solicitudes y canjes fallidos, con `Retry-After`; los intentos fallidos se registran sin contenido sensible.
- **OA-FR-13**: ningún valor secreto (código, verificador, token, `state`) se escribe en registros, métricas ni auditoría; se guardan solo los resúmenes necesarios para su comprobación, con caducidad y purga.
- **OA-FR-14**: el inicio de sesión actual con email y contraseña no cambia de comportamiento ni de contrato.
- **OA-FR-15**: las páginas nuevas cumplen las reglas de interfaz del proyecto (UXEF): etiquetas, foco, teclado, funcionamiento sin JavaScript, contraste AA, tema claro y oscuro con los tokens del sistema de diseño, y textos en español.
- **OA-FR-16**: el contrato `/api/v1` (OpenAPI y guía) documenta las rutas nuevas y los errores; solo se añaden rutas y campos opcionales.

### Key Entities

- **Solicitud de autorización**: petición en curso de una app (identificador, retorno, desafío, `state`, intención, nombre de equipo, caducidad corta); no contiene contenido de la persona.
- **Código de autorización**: valor de un solo uso con vida muy corta, ligado a la solicitud, la cuenta y el desafío; se guarda solo su resumen.
- **Cliente de escritorio de una app**: configuración de la app que permite el flujo (activado, camino de retorno permitido).
- **Sesión de app**: la sesión existente (token opaco ligado a la app, 30 días deslizantes), con el origen «navegador» o «contraseña» como dato de auditoría.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: una persona con cuenta completa el inicio de sesión desde la app, con la sesión web ya abierta, en no más de 10 segundos y 2 acciones (abrir y confirmar).
- **SC-002**: una persona nueva puede completar registro y primer inicio de sesión con la app en menos de 5 minutos, sin teclear credenciales dentro de la app.
- **SC-003**: el 100 % de las autorizaciones con retorno, desafío o `state` inválidos se rechazan sin emitir código ni redirigir a un destino no válido.
- **SC-004**: ningún código puede canjearse dos veces, ni después de su vida corta, ni con un verificador distinto.
- **SC-005**: ningún secreto aparece en registros, métricas ni auditoría tras una batería de pruebas con todos los casos.
- **SC-006**: las pruebas de compatibilidad del inicio de sesión actual y de todos los contratos existentes siguen en verde.
- **SC-007**: las páginas nuevas pasan la comprobación de accesibilidad automática en ambos temas sin infracciones serias ni críticas.

## Assumptions

Dudas resueltas con el valor conservador, sin consultar al propietario:

1. **Vida del código**: 60 segundos. **Vida de la solicitud**: 10 minutos.
2. **Confirmación siempre obligatoria**: aunque exista sesión web, nunca se concede en silencio.
3. **Sin refresco de token**: no se crea un token de refresco; la renovación es la caducidad deslizante existente (30 días de actividad) y, al caducar, la app vuelve a pedir el inicio de sesión por navegador.
4. **Retorno**: solo `http` y loopback con puerto de 1024 a 65535 y un único camino por app (por defecto `/callback`); se admite `127.0.0.1` y `[::1]`; `localhost` no.
5. **PKCE**: solo S256; el verificador de 43 a 128 caracteres.
6. **Registro**: la autorización no continúa automáticamente tras verificar el email; la persona reinicia desde la app.
7. **Nombre de equipo**: se toma de la solicitud, se marca como «no verificado» y se recorta a 64 caracteres.
8. **Por app**: el flujo está desactivado por defecto; se activa para `secretario` al configurarla (decisión de despliegue).
9. **Compatibilidad**: solo rutas y campos nuevos opcionales en `/api/v1`; el esquema de errores es el actual.
10. **Verificación pendiente**: comportamiento real del retorno local en Tauri 2 en Windows y Linux (cortafuegos, puerto libre, apertura del navegador) **no verificado** desde este repositorio; lo prueba el equipo de Secretario AI.
11. Fuera de alcance: aviso de compra completada (se usa `GET /me`), cambios en `/sync` y `/defaults`, flujo de dispositivo, esquemas de URL propios.
