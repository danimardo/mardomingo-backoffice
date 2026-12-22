# Contrato: rutas web de importación y exportación

Todas requieren rol `admin` (`accessFor(locals.user, 'admin')`); anónimo, bloqueado o sin verificar redirige a `/login`; otro rol responde `403`. Sin caché (`cache-control: private, no-store`). Las acciones usan la comprobación de origen de la web.

| Ruta                                  | Método           | Qué hace                                                                                                                                            |
| ------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin/apps/importar`                | GET              | Formulario de subida, enlaces a la guía y al esquema y la versión del formato                                                                       |
| `/admin/apps/importar?/previsualizar` | POST (multipart) | Lee el fichero (subido o pegado), valida y devuelve la vista previa en la misma página. No escribe nada                                             |
| `/admin/apps/importar?/confirmar`     | POST             | Revalida el fichero normalizado y las ediciones, importa de forma atómica y redirige a la ficha de la app con `?aviso=saved&auditoria=<id>` (UX-13) |
| `/admin/apps/importar/guia`           | GET              | Descarga `guia-fichero-aplicacion.md` (`text/markdown; charset=utf-8`, `attachment`)                                                                |
| `/admin/apps/importar/esquema`        | GET              | Descarga el JSON Schema generado (`application/schema+json`, `attachment`)                                                                          |
| `/admin/apps/[slug]/exportar`         | GET              | Descarga `<slug>.app.json` (`application/json`, `attachment`). `404` si la app no existe                                                            |

## Formulario `previsualizar`

- Campos: `fichero` (archivo, opcional) o `texto` (área de texto, opcional); exactamente uno con contenido.
- Se comprueba `fichero.size` contra `app_import_max_kb` **antes** de leerlo; superado → error del campo sin procesar.
- Resultado en `form`: `{ preview }` con la app (nueva o existente y sus diferencias), las operaciones («añadir» o «ya existe») con los valores propuestos, los errores por campo (con ruta) y los avisos.
- Si hay errores bloqueantes, no se ofrece el formulario de confirmación.

## Formulario `confirmar`

- Campos: `documento` (JSON normalizado, oculto), `motivo` (1–500 caracteres, obligatorio), y por cada operación nueva `op.<clave>.activa` (casilla), `op.<clave>.modelo`, `op.<clave>.respaldos`, `op.<clave>.tope`, `op.<clave>.margen`.
- El servidor **ignora cualquier valor de dinero que no venga de estos campos** y revalida todo: esquema, límites, modelos conocidos, topes y márgenes máximos, reglas de coherencia, estado actual de la base.
- Respuestas: éxito → `303` a `/admin/apps/<slug>` con el aviso; error de validación → `400` con la vista previa de nuevo y los errores; nada que añadir → `409` informativo («No hay operaciones nuevas»); ninguna escritura en errores.
- Errores de dominio nuevos: `IMPORT_NOTHING_TO_ADD`, `IMPORT_INVALID_FILE`, `IMPORT_MODEL_UNKNOWN`, `IMPORT_CEILING_EXCEEDED`; todos se muestran como mensajes en Paraglide, sin texto del fichero en el registro.

## Estados de la pantalla (16.6)

- **Inicial**: formulario y enlaces.
- **Error de fichero**: mensaje y lista de errores con ruta de campo.
- **Vista previa**: tarjetas de app y operaciones; casillas; edición de modelo y topes; motivo; botón primario único «Importar».
- **Nada que añadir**: aviso y sin botón de confirmar.
- **Éxito**: redirección a la ficha con aviso y enlace a la auditoría.
- **Sin permiso**: `403`/redirección a `/login`.

## Seguridad

- Sin endpoint de API ni token: solo sesión de administrador y comprobación de origen.
- El fichero no se guarda; la vista previa lo devuelve en el HTML al propio administrador (campo oculto).
- Los nombres de archivo del `Content-Disposition` salen del `slug` validado (solo `[a-z0-9-]`).
- No se registran contenidos del fichero (principio XI); solo `appSlug`, número de operaciones y la `reason` de rechazo.
