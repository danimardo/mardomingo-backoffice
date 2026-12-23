# Contrato de rutas web (009)

Sin cambios en `/api/v1` ni en el OpenAPI. Todo funciona sin JavaScript (form actions y filtros GET).

## Administración (rol `admin` comprobado en cada `load` y action)

| Ruta                                | Entrada                                                                                  | Resultado                                                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `/admin/usuarios`                   | —                                                                                        | Añade los enlaces «Invitar usuario» e «Invitaciones».                                                                             |
| `/admin/usuarios/invitar` `revisar` | `correo`, `creditos`, `caducidad` (`dias`/`sin`), `dias`, `mensaje`, `sinTope`, `motivo` | No escribe. Muestra resumen con euros y avisos (dominio desechable, forma normalizada compartida) y una `clave`. 400 con errores. |
| `/admin/usuarios/invitar` `enviar`  | lo anterior + `clave`, `confirmado=true`                                                 | Crea y envía; 303 a la ficha de la invitación. Con cuenta verificada o pendiente previa: 400 con enlace a la cuenta o invitación. |
| `/admin/usuarios/invitaciones`      | GET `pagina`, `orden` (`fecha`, `correo`, `saldo`, `estado`), `dir`                      | Lista de 25 con estado, saldo, fechas y último envío.                                                                             |
| `/admin/usuarios/invitaciones/[id]` | actions `reenviar`, `anular` (`motivo`), `borrarDatos` (`motivo`, `confirmado=true`)     | 303 con aviso y enlace a la auditoría. Ya aceptada: mensaje y sin cambios. Reenvío antes de 60 s: 429 con el tiempo que falta.    |

## Pública

| Ruta                    | Entrada                                                                                                          | Resultado                                                                                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/invitacion` (GET)     | `token`                                                                                                          | Válido: correo (no editable), saldo, caducidad y formulario. No válido (usado, caducado, anulado, sustituido, inventado o de una cuenta bloqueada): el mismo aviso con el correo de soporte, sin datos. Con sesión abierta: pide cerrarla. |
| `/invitacion` `aceptar` | `token`, `password`, `passwordConfirm`, `acceptTerms`, `acceptPrivacy`, `acceptAup`, `ageDeclaration`, versiones | Éxito: 303 a `/panel` con sesión (o a `/login` si la sesión no se abre). 400 sin devolver contraseñas; versión legal cambiada: 409 con las vigentes; 429 por IP.                                                                           |

Cabeceras de `/invitacion`: `Cache-Control: private, no-store`, `Referrer-Policy: strict-origin`, `X-Robots-Tag: noindex`.

`strict-origin` y no `no-referrer`: con `no-referrer` el navegador envía `Origin: null` en el formulario sin JavaScript y la
comprobación de origen lo rechazaría; con `strict-origin` tampoco sale el enlace como `Referer`, solo el origen.

Con una cuenta verificada el enlace vale (IN-FR-030). Acciones de la ruta: `aceptar` y `salir` (cierra la sesión abierta y vuelve
al enlace).
