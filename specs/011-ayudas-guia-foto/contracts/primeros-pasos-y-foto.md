# Contrato de rutas y formularios: primeros pasos y foto

Todas exigen sesión verificada (o rol `admin`); los POST pasan la comprobación de origen de la web.

| Ruta                                      | Entrada                                                                         | Resultado                                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/panel` `?/cerrarPrimerosPasos`          | —                                                                               | 303 a `/panel`; idempotente                                                                                                                        |
| `/panel/perfil` `?/subirFoto`             | `multipart/form-data`: `foto`; opcionales `recorteX`, `recorteY`, `recorteLado` | 303 `?aviso=photo_saved`; `fail(400)` con el motivo; `fail(429)` al superar 10 por hora                                                            |
| `/panel/perfil` `?/quitarFoto`            | `confirmado`                                                                    | 303 `?aviso=photo_removed`                                                                                                                         |
| `GET /panel/perfil/foto`                  | —                                                                               | la foto propia, o 404                                                                                                                              |
| `/admin/usuarios/[userId]` `?/quitarFoto` | `motivo` (1 a 500), `confirmado=true`                                           | 303 con `?aviso=saved&auditoria=<id>`; `fail(400)` sin motivo; sin confirmar solo previsualiza; sin foto no cambia ni audita; sin rol `admin`, 403 |
| `GET /admin/usuarios/[userId]/foto`       | —                                                                               | la foto de esa cuenta, o 404; sin rol `admin`, 403 como el resto de administración                                                                 |

- Recorte: enteros de 0 a 1.000.000, relativos a la imagen **ya orientada** (`recorteX`, `recorteY` sobre ancho y alto; `recorteLado` sobre
  el lado corto). O los tres o ninguno; fuera de rango o que se salga de la imagen, `fail(400)`. Sin ellos, cuadrado central.
- Fichero: `z.file()` de hasta 8 MB (cabe en `BODY_SIZE_LIMIT=10M`), firma JPEG, PNG o WebP, lado mínimo 64 px, máximo 24 Mpx. Con JavaScript, el navegador sustituye antes de enviar la imagen que pasa de 24 Mpx por una copia de 4096 px de lado largo (JPEG, o PNG si el original no era JPEG y cabe).
- Respuesta de imagen: `Content-Type: image/webp`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-cache`, `ETag` y 304.
- Exportación RGPD: `profilePhoto: { contentType, updatedAt, dataBase64 } | null` `profile.onboardingDismissedAt` y `profile.photoRemovedByAdminAt`. `schemaVersion`
  sigue en 1 (campos añadidos, como en la 009).
- API `/api/v1` y OpenAPI: sin cambios.

Aviso de retirada: el `load` de `/panel/perfil` devuelve `photoRemovedByAdmin` (booleano, sin fecha ni motivo) mientras
`user.photo_removed_by_admin_at` no sea nula; subir una foto la anula. No hay ruta ni acción para cerrarlo y no se envía correo.

Auditoría (`admin_audit`): acción de retirada de foto sobre la cuenta, con motivo; los valores anterior y nuevo solo indican si había
foto y su fecha, nunca la imagen ni un resumen de ella.

## Eventos de log (`accounts/events.ts`)

| Evento                            | Nivel | Campos                                                               | Cuándo                                                      |
| --------------------------------- | ----- | -------------------------------------------------------------------- | ----------------------------------------------------------- |
| `accounts.photo.saved`            | info  | `userId`                                                             | foto guardada                                               |
| `accounts.photo.removed`          | info  | `userId`                                                             | foto quitada                                                |
| `accounts.photo.removed_by_admin` | info  | `userId` (cuenta afectada)                                           | el administrador la quita; el motivo solo va a la auditoría |
| `accounts.photo.rejected`         | info  | `userId`, `reason` (`type`, `size`, `dimensions`, `damaged`, `rate`) | rechazo                                                     |
| `accounts.onboarding.dismissed`   | info  | `userId`                                                             | tarjeta cerrada                                             |
