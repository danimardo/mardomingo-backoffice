# Alta de apps por fichero

Procedimiento para dar de alta una app, o añadirle operaciones, importando un fichero JSON desde el panel de administración (spec 005, BE-FR-101 a 104). No hay API ni línea de comandos para esto: solo el administrador, en `/admin/apps/importar`.

## Cuándo usarlo

- Una app nueva cuyo programador (o su agente de IA) ya conoce sus operaciones.
- Una app que ya existe y a la que le faltan operaciones: el fichero puede traer las que ya tiene; las existentes **no se tocan** y solo se añaden las de clave nueva.
- Para el alta de una sola operación suelta, el alta manual en la ficha de la app sigue siendo más rápida.

## Qué entregar al programador

En `/admin/apps/importar`, sección «Documentación del formato»: la **guía** (Markdown) y el **JSON Schema**. Ambos están también en el repositorio (`docs/apps/`). Los ejemplos válidos están en `docs/apps/ejemplos/`. Una app ya creada se puede **exportar** desde su ficha para usarla como modelo.

## Pasos

1. Sube el fichero (o pega su contenido) y pulsa «Ver vista previa». Si algo no cumple el formato, no se crea nada y se indica la ruta del campo y la causa.
2. Revisa la vista previa:
   - Si la app es nueva o ya existe, y qué operaciones se añadirán o ya existen.
   - Las diferencias de identidad y de sincronización con la app actual (solo informativas: no se aplican).
3. **Aprueba el dinero** de cada operación nueva. Lo que trae el fichero son solo propuestas:
   - Modelo y modelos de respaldo: deben ser del catálogo de modelos conocidos. Si el catálogo está vacío, no se puede confirmar (sincroniza los modelos primero).
   - Tope de coste por operación, en micro-créditos (1 crédito = 1.000.000), dentro del máximo vigente.
   - Margen propio, opcional, dentro de los límites vigentes.
   - Marca «Activa al importar» solo si la operación debe poder usarse ya; una operación activa necesita modelo. Las no marcadas quedan inactivas.
4. Escribe el **motivo** (1 a 500 caracteres) y pulsa «Importar». Queda una entrada de auditoría (`apps.import`) con quién, cuándo, la app y las operaciones creadas, sin el fichero.
5. Comprueba la ficha de la app: operaciones, modelo y tope de cada una.

## Límites y ajustes

Se editan en `/admin/economia` (parámetros globales, con vista previa, motivo y confirmación):

| Ajuste                                | Por defecto | Qué limita                              |
| ------------------------------------- | ----------- | --------------------------------------- |
| `app_import_max_kb`                   | 256         | Tamaño del fichero (KB)                 |
| `app_import_max_operations`           | 50          | Operaciones por fichero                 |
| `app_import_max_operation_cost_micro` | 250.000.000 | Tope de coste máximo por operación (µc) |
| `app_import_max_margin_ppm`           | 4.000.000   | Margen máximo por operación (ppm)       |

## Limitaciones de la versión 1

- Solo operaciones de modo `libre`; las de modo `plantilla` se rechazan.
- No se importan ajustes por app, valores predeterminados de sincronización, anuncios ni textos legales.
- Una app no se puede llamar `importar` (chocaría con la ruta de esta pantalla).
- Reimportar nunca modifica lo existente: para cambiar una operación se usa la ficha de la app.

## Exportar

En la ficha de la app, «Exportar» descarga `<slug>.app.json` con la identidad, todas las operaciones (activas e inactivas) y el esquema de sincronización, con los valores vigentes como propuestas. Sirve de copia de seguridad y de ejemplo real, y se puede volver a importar.
