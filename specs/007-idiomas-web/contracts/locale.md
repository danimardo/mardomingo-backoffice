# Contrato de idioma

## Resolución (`resolveLocale`)

| Superficie                 | Orden                                                                | Reserva |
| -------------------------- | -------------------------------------------------------------------- | ------- |
| Administración (`/admin…`) | —                                                                    | `es`    |
| Pública con prefijo        | prefijo                                                              | —       |
| Pública sin prefijo        | sirve `es`; redirige si cookie, cuenta o navegador piden otro activo | `es`    |
| Resto de la web            | cookie → cuenta → navegador                                          | `en`    |
| API                        | `Accept-Language` → cuenta                                           | `es`    |
| Correo a usuario           | `user.locale` (o el de la invitación)                                | `es`    |

- Navegador: etiquetas de `Accept-Language` por `q` (las de `q=0` se ignoran); se compara el idioma base. Hay preferencia
  declarada si hay al menos una etiqueta válida: si ninguna está activa, `en`. Cabecera ausente, vacía, `*` o mal formada:
  sin preferencia.
- Solo cuentan los idiomas activos; un valor guardado no activo se ignora.

## Cookies

| Nombre        | Valor             | Atributos                                               |
| ------------- | ----------------- | ------------------------------------------------------- |
| `mm_locale`   | idioma activo     | `Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age` 1 año |
| `mm_currency` | ISO 4217 o `none` | igual                                                   |

Solo se escriben al elegir en el selector o en el perfil.

## Rutas

| Ruta                                                                                      | Cambio                                                                                                               |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/`, `/precios`, `/apps/{slug}`, `/terminos`, `/privacidad`, `/cookies`, `/uso-aceptable` | añaden las variantes `/{en,fr,de,it,pt,hi}/…`                                                                        |
| `/preferencias?/idioma` (POST)                                                            | `{ locale, redirectTo }` → cookie, cuenta si hay sesión, 303 a `redirectTo` (con el prefijo que toque si es pública) |
| `/preferencias?/moneda` (POST)                                                            | `{ currency, redirectTo }`; `auto` borra la cookie y la elección de la cuenta                                        |
| `/sitemap.xml`                                                                            | una entrada por página e idioma activo, con `xhtml:link` alternativos                                                |

Cada página pública lleva `<link rel="alternate" hreflang>` de cada idioma activo y `x-default` (la versión `en`; con `en`
sin activar no se publica ninguno), y `<link rel="canonical">` propio.

## API

Sin cambios de forma. `error.message` sigue la fila «API». Se documenta `Accept-Language` como cabecera opcional en OpenAPI.

## Enlace al texto vinculante (ID-FR-022)

`?idioma=es` en una página pública sin prefijo anula la redirección por preferencia. Solo lo usa el enlace al español de los
documentos legales; sin él, quien prefiere otro idioma volvería a la página de la que viene.
