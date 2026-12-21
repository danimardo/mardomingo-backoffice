# Research: Inicio de sesión y registro de apps de escritorio mediante el navegador

**Feature**: `003-login-navegador-secretario` · **Fecha**: 2026-12-20

Todas las dudas se resuelven con el valor conservador (instrucción del propietario). Lo que no se pudo comprobar desde este repositorio se marca **no verificado**.

## D-01 · Mecanismo: Authorization Code + PKCE (S256) con retorno por loopback

- **Decisión**: el cliente (app de escritorio) abre el navegador en `GET /autorizar`, la persona confirma, y el navegador vuelve a `http://127.0.0.1:<puerto>/<camino>` con `code` y `state`; la app canjea el código en `POST /api/v1/auth/token` con el verificador PKCE. Cliente **público**: no hay secreto.
- **Rationale**: es lo que fija RFC 8252 para apps nativas y RFC 7636 para clientes públicos; decisión del propietario (2026-12-20).
- **Alternativas**: flujo de dispositivo (peor experiencia, fuera de alcance); esquema propio `secretario://` (interceptable por otras apps, hay que registrarlo por sistema operativo; fuera de alcance); token en la redirección (flujo implícito: descartado por RFC 9700, el token quedaría en el historial y en registros del navegador).

## D-02 · El token nunca viaja en la redirección

- **Decisión**: la redirección solo lleva `code` (un solo uso, 60 s) y `state`. El token se entrega en la respuesta del canje, por HTTPS al dominio del backend.
- **Rationale**: lo que pasa por el puerto local lo puede leer otro proceso del equipo; sin el verificador PKCE el código no sirve.

## D-03 · Dónde vive: `accounts` (sesiones), con ajustes en `apps`

- **Decisión**: la tabla, el servicio y las rutas pertenecen a `accounts` (dueña de `session` y del inicio de sesión); los ajustes por app (`browser_login_enabled`, `browser_login_redirect_path`) son claves de `app_settings` (dueña: `apps`, anterior a `accounts`, sin migración).
- **Rationale**: ARCHITECTURE.md §3: `accounts` (8) puede depender de `apps` (3) y `legal` (4). Una funcionalidad nueva (`oauth`) crearía una tercera cosa que escribe sesiones.
- **Alternativa**: funcionalidad nueva `oauth` posterior a `accounts`: más separación, pero duplica el alta de sesión y obliga a abrir su API.

## D-04 · Una sola tabla: `oauth_authorizations`

- **Decisión**: una fila por solicitud con su ciclo de vida (`pending` → `approved` → `redeemed`, o `denied`/`expired`/`revoked`), el resumen SHA-256 del identificador opaco de la solicitud y del código, el desafío PKCE, el retorno y el `state` para devolverlo. Se purga a las 24 h.
- **Rationale**: dos tablas (solicitud y código) no aportan: el código nace de la solicitud y muere con ella.
- **Alternativas**: JWT firmado sin estado (no se puede invalidar tras un solo uso); guardar el `state` solo en el cliente (el servidor tiene que devolverlo).

## D-05 · Identificadores opacos, solo resúmenes en la base

- **Decisión**: identificador de solicitud y código: 32 bytes aleatorios (CSPRNG), en base64url; en la base solo `sha256(valor)`. Comparación del resumen en tiempo constante. El `state` se guarda tal cual (lo elige el cliente, no es secreto de servidor) pero **no se registra**.
- **Rationale**: constitución III y XI (nada sensible en registros); un volcado de la base no permite canjear.

## D-06 · Validación del retorno: exacta y sin redirección ante error

- **Decisión**: `http`, anfitrión `127.0.0.1` o `[::1]`, puerto 1024–65535, camino igual al registrado para la app (por defecto `/callback`), sin consulta ni fragmento ni credenciales. `localhost` no se admite (puede resolver a otra cosa). Se compara con `new URL` y comparación de componentes, no con prefijos ni expresiones. Si falla, **no se redirige**: se muestra un error en la propia página.
- **Rationale**: RFC 8252 §7.3 y §8.4 (loopback) y evita el redirector abierto. El puerto lo elige la app libremente (RFC 8252), por eso no puede fijarse.

## D-07 · Confirmación siempre obligatoria y nombre de equipo «no verificado»

- **Decisión**: aunque haya sesión web, se pide pulsar «Permitir». Se muestra el nombre de la app (de nuestra base, no del cliente) y el nombre del equipo que declara la solicitud, escapado, recortado a 64 caracteres y marcado «sin verificar».
- **Rationale**: evita el «login CSRF» (una página maliciosa abre `/autorizar` con su propio `state` y la víctima conecta su cuenta a la app del atacante); el ataque de phishing de consentimiento se mitiga mostrando app y equipo.

## D-08 · `form-action 'self'` impide redirigir al retorno local desde el formulario (hallazgo)

- **Hallazgo**: `svelte.config.js` fija `form-action 'self'`. Chromium aplica `form-action` también a las redirecciones que siguen al envío de un formulario; una respuesta 303 a `http://127.0.0.1:…` tras «Permitir» se bloquearía. **No verificado en navegador** (no se ha ejecutado desde este repositorio).
- **Decisión**: «Permitir» y «Cancelar» responden `200` con una página intermedia («Volviendo a la app…») que contiene un **enlace** «Volver a la app» y una redirección `<meta http-equiv="refresh">` al retorno. Las navegaciones iniciadas por enlace o `refresh` no las gobierna `form-action`. Funciona sin JavaScript y sirve de plan B visible si la app tarda en responder. La CSP global no se relaja.
- **Alternativas**: ampliar `form-action` solo en estas rutas a `http://127.0.0.1:*` y `http://[::1]:*` (más simple, pero abre una excepción de CSP; queda como plan B si la prueba real falla); redirección 303 sin más (se bloquea en Chromium).
- **Verificación**: prueba E2E en Chromium, Firefox y WebKit contra un servidor local (T-quickstart); CSP intacta.

## D-09 · Sin token de refresco

- **Decisión**: la renovación es la caducidad deslizante existente (30 días de actividad). Al caducar o revocarse, la app recibe `401 UNAUTHENTICATED` y vuelve a lanzar el flujo.
- **Rationale**: un token de refresco es una credencial más de larga vida que la app tendría que custodiar y rotar; el modelo actual ya cubre el caso y es lo que pide LexVox/Secretario («renovación o recuperación» = volver a entrar en un clic con la sesión web).

## D-10 · Ajuste por app, desactivado por defecto

- **Decisión**: `browser_login_enabled` (booleano, `false`) y `browser_login_redirect_path` (texto, `/callback`) por app. Se activa en el panel, no en código. Sin migración.
- **Rationale**: una app nueva no debe poder emitir sesiones por navegador hasta que el administrador lo decida; encaja con el principio VIII.

## D-11 · Límites de frecuencia

- **Decisión**: dos ámbitos nuevos en la tabla de límites de autenticación existente: `oauth_authorize` (20 solicitudes por minuto por IP) y `oauth_token` (10 canjes fallidos por 15 min por IP y app). `429` con `Retry-After`.
- **Rationale**: reutiliza `authRateLimits` y su purga; la creación de solicitudes desde un GET sin sesión es un vector de relleno de tabla, por eso se limita y se purga a las 24 h.

## D-12 · Reutilizar el alta de sesión del inicio de sesión actual

- **Decisión**: el canje llama a la misma operación interna que crea la sesión de `POST /auth/login` (ligada a la app, con versión y nombre de equipo), extraída a una función compartida **con las pruebas actuales intactas**. El origen («navegador» o «contraseña») queda solo en el evento de registro `accounts.login.succeeded` (`method`), sin columna nueva en `session` (tabla de Better Auth).
- **Rationale**: un solo camino de emisión de sesiones; sin cambios en la tabla de otra librería.

## D-13 · Reuso del código revoca lo emitido

- **Decisión**: la fila guarda el identificador de la sesión emitida; un segundo canje con el mismo código la borra y registra `accounts.oauth.code_replayed` (RFC 6749 §4.1.2, RFC 9700).
- **Rationale**: un reuso indica que el código se filtró; lo único seguro es invalidar lo concedido.

## D-14 · Registro y verificación: no se reanuda sola

- **Decisión**: el registro iniciado con `intent=register` reutiliza `/registro?app=<slug>` y el flujo de verificación existentes; tras verificar, la persona vuelve a la app y reinicia. La solicitud original puede haber caducado (10 min).
- **Rationale**: reanudar tras un email abierto en otro navegador exigiría ligar la solicitud a un enlace de verificación; es complejidad y superficie de ataque sin necesidad.

## D-15 · Documentos legales pendientes

- **Decisión**: si la cuenta tiene documentos pendientes, la página de confirmación los lista con casilla y los acepta antes de emitir el código, con la misma regla que `POST /me/accept-terms`; la respuesta del canje sigue devolviendo `pendingAcceptances` (vacío si ya se aceptaron).
- **Rationale**: evita un viaje de ida y vuelta a la app.

## D-16 · Maintenance / app deshabilitada / bloqueada

- **Decisión**: app `disabled` → error en la propia página; cuenta bloqueada → no se emite código (misma regla que el login); mantenimiento global **no** bloquea la autorización (el inicio de sesión actual tampoco).

## D-17 · Cosas que no verifico desde aquí

- Comportamiento en Tauri 2 (Windows y Linux): apertura del navegador, cortafuegos, puerto libre, recepción de la redirección en el servidor local de la app.
- Comportamiento de D-08 en Firefox y WebKit.
- Que las extensiones de bloqueo de navegador no interfieran con la página intermedia.
