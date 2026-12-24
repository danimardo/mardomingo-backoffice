# Puesta en producción (sin staging)

Procedimiento para desplegar Cuenta Mardomingo en `https://backend.mardomingo.com` con Coolify (Docker Compose) y
Nginx Proxy Manager (NPM) externo. Sin staging (ADR 0011): producción es el único entorno y queda **cerrada a Internet**
hasta que el propietario decida abrirla. Un dominio para la API y la web (ADR 0010).

Los pasos marcados con **[propietario]** requieren cuentas o claves tuyas; el resto se pueden hacer con ayuda de Claude.

## 0. Antes de empezar

- [ ] La rama a desplegar está en `main` con el CI en verde y `pnpm validate` pasado.
- [ ] Las migraciones se han probado en local o con el contenedor de prueba (`docker compose -p mm-test up --build`).
- [ ] Puerto libre en el servidor: `ss -ltn | grep 7311` no debe devolver nada. No uses 3000 ni 8000 (los ocupa Coolify).

## 1. Claves y servicios externos [propietario]

Con `APP_ENV=production` el arranque **rechaza** valores de ejemplo y las claves de prueba de Turnstile. Si falta una
variable obligatoria, la app no arranca y el log lista **solo los nombres** que faltan.

| Servicio     | Qué crear                                                         | Variable                                          |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------- |
| Cloudflare   | Widget de Turnstile para `backend.mardomingo.com` (claves reales) | `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`   |
| OpenRouter   | Clave de uso con **límite de gasto**; opcional, clave de gestión  | `OPENROUTER_API_KEY`, `OPENROUTER_MANAGEMENT_KEY` |
| Mistral      | Clave de API (transcripción)                                      | `MISTRAL_API_KEY`                                 |
| Resend       | Clave de API y dominio `mardomingo.com` con SPF, DKIM y DMARC     | `RESEND_API_KEY`, `EMAIL_FROM`                    |
| Backblaze B2 | Bucket privado en región UE y clave de aplicación limitada a él   | `LITESTREAM_*` (ver el apartado 4)                |
| Generadas tú | Dos secretos aleatorios de al menos 32 caracteres                 | `BETTER_AUTH_SECRET`, `EMAIL_HASH_KEY`            |

Para generar los secretos: `openssl rand -hex 32` (uno para cada variable, distintos).

- `EMAIL_HASH_KEY` **no se rota nunca** (D-11): si se pierde o cambia, no se pueden comparar los emails existentes. Guárdala
  en un gestor de contraseñas además de en Coolify.
- `ADMIN_EMAIL`: el email con el que te registrarás como administrador. La cuenta que se registra y **verifica** ese email
  recibe el rol `admin`. Por eso Resend debe funcionar antes de crear la cuenta.
- Pagos: `PAYMENTS_PROVIDER=simulated` y `INVOICING_PROVIDER=none` (valores del compose). Mientras producción esté cerrada no
  se cobra nada real.

## 2. Coolify

1. Crear un recurso **Docker Compose** desde el repositorio, rama `main`, fichero `docker-compose.yml`.
2. **No asignar dominio en Coolify**: el proxy es NPM, no el de Coolify.
3. Definir las variables de entorno (las secretas, como secretas):
   - Obligatorias: `BETTER_AUTH_SECRET`, `EMAIL_HASH_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `RESEND_API_KEY`,
     `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `ADMIN_EMAIL`.
   - Ya con valor por defecto en el compose (no hace falta definirlas): `APP_ENV=production`,
     `PUBLIC_API_URL`, `PUBLIC_WEB_URL` y `BETTER_AUTH_URL` = `https://backend.mardomingo.com`, `XFF_DEPTH=1`,
     `HOST_PORT=7311`.
   - Opcionales: `OPENROUTER_MANAGEMENT_KEY` (sin ella, la alerta de saldo queda desactivada), `LOG_LEVEL` (`info`),
     `CLIENT_LOG_LEVEL` (`warn`).
4. Desplegar. El primer arranque aplica las migraciones (21 a fecha de hoy) y el contenedor debe quedar `healthy`.
5. Comprobar en el servidor: `curl -s http://127.0.0.1:7311/api/v1/health` devuelve JSON con 200.

Cambiar una variable exige reiniciar el contenedor, nunca reconstruir la imagen.

## 3. Nginx Proxy Manager y acceso restringido

1. **Proxy Host**: dominio `backend.mardomingo.com` → `http://<IP del servidor>:7311`, esquema `http`.
2. **SSL**: certificado de Let's Encrypt (reto DNS si el dominio aún no es público) y «Force SSL». NPM debe enviar `Host`,
   `X-Forwarded-For` y `X-Forwarded-Proto` (por defecto lo hace).
3. **Producción cerrada**: elige una de estas dos formas hasta el lanzamiento:
   - **Access List de NPM** (usuario y contraseña, o lista de IP permitidas) asociada al Proxy Host. Es lo más sencillo y
     deja el dominio resoluble.
   - **DNS solo interno**: sin registro público de `backend.mardomingo.com` (o resuelto solo en tu LAN o VPN).
     Con una Access List con usuario y contraseña, la API tampoco funcionará para apps externas: no es problema mientras
     solo pruebas tú.
4. **Cortafuegos del servidor**: el puerto 7311 solo debe aceptar la IP de NPM (`ufw allow from <IP de NPM> to any port 7311
proto tcp`, y `ufw deny 7311` para el resto). Sin esto cualquier equipo de la LAN podría saltarse NPM y falsificar
   `X-Forwarded-For`. Si NPM y Coolify están en el mismo equipo, basta con limitar a su red de Docker.
5. **Búferes del proxy (obligatorio)**: en el Proxy Host, pestaña «Advanced», añade:

   ```nginx
   proxy_buffer_size 16k;
   proxy_buffers 8 16k;
   proxy_busy_buffers_size 32k;
   ```

   Sin ellas, la vista previa de importación (`/admin/apps/importar`) daba **502** en el proxy aunque la aplicación
   respondía 200 (confirmado por el propietario el 2026-12-23). Si se recrea el Proxy Host, hay que volver a ponerlas.

## 4. Copia de seguridad con Litestream (activar desde el primer despliegue)

Sin `LITESTREAM_BUCKET` la app arranca **sin réplica** y lo avisa en el log. Con producción real, actívala:

1. En Backblaze B2: bucket privado en la región UE y una clave de aplicación **limitada a ese bucket**.
2. En Coolify define `LITESTREAM_BUCKET`, `LITESTREAM_ENDPOINT` (por ejemplo `https://s3.eu-central-003.backblazeb2.com`),
   `LITESTREAM_REGION` (por ejemplo `eu-central-003`), `LITESTREAM_ACCESS_KEY_ID` y `LITESTREAM_SECRET_ACCESS_KEY`.
3. Reinicia. En el log debe verse que Litestream replica y en el bucket debe aparecer la carpeta `cuenta-mardomingo/app.db`.
4. Haz el **simulacro de restauración** de `docs/operaciones/restauracion.md` antes de abrir a Internet: el dinero de los
   usuarios depende de él.

## 5. Primer acceso y administrador

1. Con el acceso restringido de NPM activo, abre `https://backend.mardomingo.com/registro`.
2. Regístrate con el email de `ADMIN_EMAIL` y una contraseña de 8 a 128 caracteres. Resuelve el captcha real.
3. Verifica el email con el enlace que llega por Resend. Al verificarlo, la cuenta recibe el rol `admin` (nunca hay más
   de una).
4. Entra en `/admin` y revisa los ajustes y los precios.

## 6. Verificaciones obligatorias en producción cerrada

Antes de dar por buenos los límites por IP y de abrir al público (constitución, «Proxy, puerto e IP del cliente»):

- [ ] Se registra la **IP real del cliente** (no la de NPM) en el registro y en las sesiones.
- [ ] `url.origin` es `https://backend.mardomingo.com` y los formularios no reciben un `403` de la comprobación de origen.
- [ ] Un `X-Forwarded-For` falsificado por el cliente **no** cambia la IP registrada.
- [ ] El puerto 7311 no responde desde equipos distintos de NPM (`curl http://<IP>:7311/api/v1/health` desde otro equipo
      de la LAN debe fallar).
- [ ] Humo contra producción: `E2E_BASE_URL=https://backend.mardomingo.com pnpm exec playwright test e2e/smoke.spec.ts --project=chromium`
      (solo lectura; con Access List hay que permitir la IP desde la que lo lanzas).
- [ ] Emails de verificación y de recuperación recibidos y legibles en Gmail, Outlook y Apple Mail
      (`docs/operaciones/verificacion-staging.md`).
- [ ] Simulacro de restauración de Litestream hecho (apartado 4).

## 7. Cada despliegue siguiente

1. PR a `main` con `pnpm validate` y el CI en verde.
2. Migraciones probadas antes en local y en el contenedor de prueba; si son destructivas, ver `docs/operaciones/migraciones.md`.
3. Confirmar que Litestream replica (hay un snapshot reciente) **antes** de desplegar.
4. Desplegar desde Coolify. Parada previa: nunca hay dos contenedores escribiendo en el mismo SQLite.
5. Comprobar `healthy`, `GET /api/v1/health` y el humo.

## 8. Abrir a Internet (cuando lo decidas)

1. Terminar el apartado 6 sin pendientes.
2. Quitar la Access List de NPM (o publicar el DNS) y comprobar desde fuera de tu red.
3. En GitHub (Settings → Secrets and variables → Actions → Variables) crear `PRODUCTION_SMOKE_ENABLED=true` para que el CI
   lance el humo tras cada despliegue de `main`.
4. Revisar los textos legales y la política de cookies, y las pruebas de usabilidad de `Historias.md` (antes del
   lanzamiento público con cobros reales).

## Al desplegar el inglés (spec 007)

El inglés queda activo con el propio despliegue (web, correos, API, mapa del sitio y selector del pie). **Justo después:**

1. Publicar en `/admin/legal` una versión de la política de cookies que nombre `mm_locale` (borrador, con huecos por
   completar, en `docs/legal/borradores/cookies.md`).
2. Publicar el inglés de los documentos legales (`docs/legal/borradores/en/`); sin él se ven en español con un aviso.
3. Rellenar «Otros idiomas» en administración con `docs/i18n/contenido-en.md`.

## Si algo sale mal

- **No arranca**: el log lista los nombres de las variables que faltan o son inválidas, nunca sus valores.
- **`captcha_invalid` al registrarse**: `TURNSTILE_SECRET` no corresponde a la clave del sitio, o el widget no tiene
  `backend.mardomingo.com` entre sus dominios.
- **`403` al enviar un formulario**: NPM no envía `X-Forwarded-Proto` o cambia `Host`.
- **IP de todos los clientes igual a la de NPM**: `XFF_DEPTH` o `ADDRESS_HEADER` mal definidos.
- **Restaurar la base de datos**: `docs/operaciones/restauracion.md`.
