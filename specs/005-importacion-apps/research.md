# Research: Importación y exportación de aplicaciones

Sin `NEEDS CLARIFICATION` en el contexto técnico. Decisiones con la evidencia del repositorio (rama `005-importacion-apps` sobre `main` en `ec3b275`).

## D-01 · Reutilizar los esquemas existentes del fichero

- **Decisión**: `AppFile` se compone con los esquemas Zod ya exportados por `features/apps/json-schemas.ts` (`ClientTypes`, `AllowedOrigins`, `AppLinks`, `SyncSchema`, `Capabilities`, `OperationLimits`, `FallbackModels`, `TranscriptionConfig`, `SpeechConfig`) y por `domain/slug.ts`. Objetos `strictObject`.
- **Razón**: un único origen de verdad; lo que el importador acepta es exactamente lo que el panel acepta. Rechaza campos desconocidos (IM-FR-06).
- **Alternativa**: copiar las reglas en un esquema nuevo (deriva con el tiempo).

## D-02 · Atomicidad: núcleo transaccional compartido

- **Hallazgo**: `createApp` y `createOperation` (en `service.ts`) validan, abren su propia `immediateTransaction` y auditan **cada una** con un motivo. Llamarlas en bucle daría N transacciones y N entradas de auditoría, y un fallo a mitad dejaría una app a medias.
- **Decisión**: extraer de cada una su núcleo que recibe `tx` (validación + inserción) y que las dos funciones actuales siguen llamando sin cambiar su comportamiento ni su API; `importApp` abre **una** transacción, inserta la app si no existe y las operaciones nuevas, y escribe **una** entrada de auditoría.
- **Razón**: IM-FR-17 y IM-FR-25. La refactorización está cubierta por los tests actuales de `apps` (`apps.int.test.ts`, `slug.int.test.ts`, `create-operation-reason.int.test.ts`).
- **Riesgo**: tocar código que hoy funciona. **Mitigación**: refactor mecánico primero (tarea propia), con la suite de `apps` en verde antes y después.

## D-03 · Sin estado en el servidor entre vista previa y confirmación

- **Decisión**: la vista previa renderiza el fichero **normalizado** en un campo oculto del formulario de confirmación, junto con las ediciones del administrador (modelo, respaldos, tope, margen, activa) y el motivo. `confirmar` **revalida todo desde cero** (esquema, límites, modelos, estado actual de la base) y no confía en nada de la vista previa.
- **Razón**: IM-FR-27 (el fichero no se guarda); funciona sin JavaScript; el reproceso protege de condiciones de carrera (D-06). Un administrador que manipule el campo oculto solo se perjudica a sí mismo y pasa igualmente toda la validación.
- **Alternativas**: guardar la vista previa en base de datos con caducidad (estado persistente, tabla nueva, purga) o en memoria (viola el estado de módulo permitido solo en `*.cache.ts`). Descartadas por complejidad y por el requisito de no almacenar el fichero.
- **Límite**: el campo oculto cabe en el tamaño máximo del fichero (por defecto 256 KB) y el cuerpo en `BODY_SIZE_LIMIT` (10 MB).

## D-04 · Subida de fichero y alternativas de entrada

- **Decisión**: formulario `multipart/form-data` con `<input type="file" accept=".json,application/json">` y, como alternativa accesible, un `<textarea>` para pegar el JSON. Se lee `File.text()` en la acción, tras comprobar `size` contra el límite **antes** de leer.
- **Razón**: sin JavaScript; el área de texto sirve cuando el fichero llega por chat o correo.

## D-05 · «Lista de modelos aprobados» (decidido por el propietario)

- **Hallazgo**: no existe una lista de «modelos aprobados» como concepto de ejecución. Los modelos aprobados de Secretario son datos de `defaults.ts` (`approvedOperationOf`, aprobados el 2026-10-11); el catálogo de modelos conocidos con su precio vive en `ai` (`modelPricesOf`, caché de precios). `apps` no puede importar `ai` (`ARCHITECTURE.md` §3).
- **Decisión de partida**: «aprobado» = «presente en el catálogo de modelos conocidos de `ai`». La ruta lo calcula y lo pasa al servicio como `knownModels: ReadonlySet<string>`. Un modelo desconocido bloquea la confirmación y el administrador debe elegir uno conocido o dejarlo sin asignar.
- **Decidido por el propietario (2026-12-21)**: rige el catálogo de modelos conocidos y la vista previa donde él aprueba; sin lista aprobada nueva.
- **Riesgo**: si la caché de precios está vacía, ningún modelo sería válido. **Mitigación**: tarea de verificación (el catálogo se siembra con el seed; test de integración con catálogo vacío = error claro, no aceptación ciega).

## D-06 · Concurrencia

- **Decisión**: `importApp` usa `immediateTransaction` (bloqueo de escritura de SQLite), relee dentro de la transacción qué claves existen y trata una clave que apareció entre la vista previa y la confirmación como «ya existe» (no duplica). El índice único `app_operations_app_key_unique` es la red de seguridad: una violación se convierte en el mismo resultado.
- **Razón**: IM-FR-17 y los casos límite de la spec. Una segunda confirmación idéntica no añade nada y lo informa.

## D-07 · Ajustes del importador y topes (decidido por el propietario)

- **Hallazgo**: no hay hoy un ajuste de «tope máximo de coste por operación» ni de «margen máximo». Existen `max_text_chars`, `max_audio_mb`, etc. (todo en `SETTING_SCHEMAS`).
- **Decisión de partida**: añadir cuatro ajustes con valor por defecto sembrado, editables en el panel como los demás: `app_import_max_kb` (256), `app_import_max_operations` (50), `app_import_max_operation_cost_micro` (máximo del tope de coste propuesto o aprobado) y `app_import_max_margin_ppm` (margen máximo; el mínimo ya es 1 000 000 ppm por la restricción de la tabla).
- **Valores por defecto de los topes — decididos por el propietario (2026-12-21)**: tope de coste máximo de 250 créditos (250 000 000 µc; el mayor tope aprobado hoy es 200 créditos, el de la imagen de Secretario) y margen máximo de 4 000 000 ppm (el doble del margen global). Se anotan en `Historias.md` §9.
- **Razón**: constitución VIII (todo configurable sin redesplegar) e IM-FR-13/19.

## D-08 · Diferencias (qué cuenta como «ya existe»)

- **Decisión**: una operación existe si hay una fila con el mismo `appId` y `key`. Se compara el resto de campos solo para **informar** (diferencias en la vista previa), nunca para actualizar. Lo mismo con la identidad de la app y con `sync_schema` (comparación por igualdad estructural tras normalizar).
- **Razón**: IM-FR-16 (nunca modifica) y IM-FR-11 (informa).

## D-09 · Exportación

- **Decisión**: `exportApp` devuelve un `AppFile` desde las filas (sin `id`, fechas ni correo de personas distinto del de soporte). Modelo, respaldos, tope y margen salen como propuestas. Ruta `GET /admin/apps/[slug]/exportar` con `content-disposition: attachment; filename="<slug>.app.json"` y `cache-control: private, no-store`; JSON con sangría de 2 espacios y claves en orden estable (diferencias legibles).
- **Razón**: ida y vuelta (IM-FR-24) probada con un test de propiedad sobre apps de prueba y sobre el seed de Secretario.

## D-10 · Guía y esquema descargables

- **Decisión**: la guía vive en `docs/apps/guia-fichero-aplicacion.md` y se sirve con una importación `?raw` desde la ruta `importar/guia`; el esquema se **genera en tiempo de petición** con `z.toJSONSchema(AppFile)` en `importar/esquema` (no hay copia que pueda desfasarse). Un test fija una instantánea del esquema para detectar cambios de formato no intencionados (`docs/apps/app-file.schema.snapshot.json`).
- **Razón**: la imagen Docker no necesariamente copia `docs/`; `?raw` lo incorpora al build. Un solo origen para validar y para publicar.
- **Riesgo**: `z.toJSONSchema` no expresa algunas reglas (`refine`). **Mitigación**: la guía lo dice (el importador es la autoridad) y el test de coherencia (IM-FR-30) comprueba que el ejemplo de la guía pasa ambos.

## D-11 · Auditoría y registro

- **Decisión**: una entrada de auditoría por importación (`action: 'apps.import'`, `entity: 'app'`, `entityId`: id de la app, `after`: `{ slug, created: boolean, operations: string[] }`, `reason`: el motivo que el administrador escribe, de 1 a 500 caracteres como en el resto de acciones, BE-FR-55). Eventos de diagnóstico `apps.import.previewed`, `apps.import.rejected` (con `reason` de rechazo), `apps.import.confirmed` y `apps.export.downloaded`, sin contenido del fichero (principio XI; los eventos son únicos y con prefijo, comprobado por el test de arquitectura).
- **Hallazgo**: toda acción administrativa con efecto exige motivo (`requireReason`), por eso el formulario de confirmación lleva un campo «Motivo».

## D-12 · Documentos y coordinación con la rama 004

- **Hallazgo**: `Historias.md` está en la versión 2.24 y su último requisito es `BE-FR-100` (en `main`). La rama 004 (rediseño) también subirá la versión y añade `UX-xx`/`CA` de §16, pero no `BE-FR`.
- **Decisión**: esta funcionalidad añade `BE-FR-101` a `BE-FR-104` (formato y documentación; importación; exportación; auditoría y privacidad) y sube la versión a 2.25. Al fusionar las dos ramas se resuelve el conflicto de la tabla de versión (texto de cabecera) y de §13 a mano, y se vuelve a copiar `Historias.md` a `F:\Apps\secretario2\docs\v4-backend-spec.md` con `cmp`. **Quien fusione segundo reescribe su versión (2.26).**
- **Riesgo**: `messages/es.json` también cambia en ambas ramas; los conflictos son de añadidos y se resuelven conservando las dos.

## D-13 · Riesgos

| Riesgo                                                            | Mitigación                                                                                                                                                                   |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Refactor de `createApp`/`createOperation` rompe algo              | Refactor mecánico primero con la suite de `apps` en verde antes y después (D-02)                                                                                             |
| Un fichero malicioso o enorme sobrecarga el servidor              | Comprobar `size` antes de leer; límite configurable; `JSON.parse` con tamaño acotado; máximo de operaciones                                                                  |
| El administrador no ve el dinero que aprueba                      | La vista previa muestra modelo, respaldos, tope y margen por operación y los obliga a revisarse; el servidor ignora cualquier valor de dinero que no venga de ese formulario |
| El esquema JSON se desfasa de la validación real                  | Se genera de Zod; test de instantánea y de coherencia (IM-FR-30)                                                                                                             |
| Modelo «aprobado» ambiguo                                         | D-05: catálogo de `ai` por parámetro (decidido)                                                                                                                              |
| Conflictos con la rama 004 en `Historias.md` y `messages/es.json` | D-12: documentados; resolver al fusionar                                                                                                                                     |

## Línea base del worktree (2026-12-21)

Medida en `Z:\mardomingo-backoffice-005` sobre `main` (`ec3b275`) con las especificaciones de la 005 añadidas, Windows, en serie: `pnpm install --frozen-lockfile` 138 s; `pnpm verify:catalog` 2 s (11 componentes promovidos); `vitest` de `features/apps` 33 s en verde; `pnpm check` 64 s con 0 errores y 0 avisos. La primera ejecución de `pnpm check` en un worktree nuevo da 104 errores porque Paraglide aún no ha generado sus mensajes; tras ejecutar los tests (que los generan) pasa limpio.

## Notas de la implementación de US1 (2026-12-21)

- **Subida de fichero**: el `FileUpload` del catálogo de diseño depende de JavaScript y vacía su `<input>`, así que no sirve para un formulario que debe funcionar sin JavaScript. La pantalla usa un `<input type="file">` nativo con su etiqueta, sin crear ni cambiar componentes del sistema de diseño. Si se quiere un campo de fichero con el aspecto del sistema, hay que promoverlo según ADR 0009 y con aprobación.
- **Claves de operación**: la regla del formato es `^[a-z][a-z0-9_-]*$` (máx. 64), la misma que la API; las de Secretario llevan guiones.
- **Comprobación de origen (IM-FR-18)**: la hace el _hook_ global (`originCheck` en `hooks.server.ts`) y está probada con una petición de origen ajeno en `tests/http/admin-apps-importar.test.ts`.
- **Slug `importar`**: el patrón de slug lo admite y colisionaría con la ruta `/admin/apps/importar` (la estática gana). No se ha cambiado la regla de slugs; queda anotado.
- **Pruebas lentas por contención**: `email-timing` y `per-email-limits` fallaron una vez en el lote ampliado y pasan aisladas y en la repetición (mismo patrón que la línea base).

## Notas de US3, US4 y US5 (2026-12-21)

- **Ajustes `app_import_*` (T004b)**: se editan en `/admin/economia` (parámetros globales, con vista previa, motivo y confirmación), añadiéndolos a su lista; no se crea otra pantalla.
- **Ejemplo de Secretario (T029)**: generado exportando la app sembrada y añadiendo `describe_prompt` y `describe_snippet`; sin `$schema`, porque la URL del esquema exige sesión de administrador.
- **Coherencia de ejemplos (T031)**: el test comprueba que los tres ejemplos pasan el lector del importador (`AppFile`) y que la guía nombra todos los campos del esquema; no comprueba que sus modelos existan en el catálogo (dependen del catálogo vivo de cada despliegue; el administrador los valida en la vista previa).
- **Batería de rechazos y privacidad (T033, T036)**: ya cubiertas por `parse.test.ts`, `web/app-file.int.test.ts` (vista previa y confirmación, incluido el registro sin contenido) y `import-app.int.test.ts`; no se creó un fichero aparte `rechazos.int.test.ts`.
- **Prueba con un agente (T032, SC-005)**: pendiente, no verificable automáticamente.
- **Validación completa (T042)**: `pnpm validate` en verde el 2026-12-21 (1846 s; 2379 tests y 488 E2E). La primera pasada falló en `per-email-limits` (test de tiempos, contención, pasa aislado). El E2E de importación corre solo en Chromium, como `admin-contenido` (un único administrador por base); `test:e2e:cross-browser` no se ha ejecutado.
