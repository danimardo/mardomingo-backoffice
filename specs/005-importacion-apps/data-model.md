# Data Model: Importación y exportación de aplicaciones

**Sin migración y sin tablas nuevas.** La funcionalidad escribe en tablas existentes de `apps` y en `audit`, y añade cuatro claves de configuración.

## Tablas que se escriben (dueña: `apps`; auditoría: `audit`)

| Tabla              | Operación                            | Detalle                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps`             | INSERT (solo si el `slug` no existe) | Con los valores del fichero y los defectos de hoy: `status = 'active'`, `maintenance_active = 0`, `settings_overrides = {}`, `post_verify_text = NULL`. `enforce_version = 1` exige `min_app_version` (restricción existente)                            |
| `app_operations`   | INSERT de las claves que no existen  | Una por operación nueva; `active` según la casilla; `mode = 'libre'`; restricciones existentes (`app_operations_active_needs_model`, `chat_needs_max_output`, margen mínimo, `max_cost_micro > 0`, coherencia de `speech_config`/`transcription_config`) |
| `audit` (entradas) | INSERT, una por importación          | `action = 'apps.import'`, `entity = 'app'`, `entityId` = id de la app, `after = { slug, created, operations: [claves] }`, `reason` = motivo del administrador (1–500). Sin el fichero ni textos libres                                                   |

Nunca se hace UPDATE ni DELETE sobre filas existentes de `apps` o `app_operations`.

## Ajustes nuevos (`settings`, dueña: `apps`; `SETTING_SCHEMAS` y valor sembrado)

| Clave                                 | Tipo                     | Por defecto                                                                                                        | Significado                                                    |
| ------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `app_import_max_kb`                   | entero > 0               | 256                                                                                                                | Tamaño máximo del fichero (KB)                                 |
| `app_import_max_operations`           | entero > 0               | 50                                                                                                                 | Operaciones máximas por fichero                                |
| `app_import_max_operation_cost_micro` | entero > 0 (µc)          | 250 000 000 (250 créditos; decidido 2026-12-21: cubre el mayor tope aprobado, 200 créditos, con un 25 % de margen) | Máximo del tope de coste de una operación propuesto o aprobado |
| `app_import_max_margin_ppm`           | entero ≥ 1 000 000 (ppm) | 4 000 000 (decidido el 2026-12-21: el doble del margen global de 2 000 000 ppm)                                    | Margen máximo de una operación                                 |

Se editan en el panel como el resto de ajustes y se documentan en `Historias.md` §9.

## Estructuras en memoria (sin persistencia)

- **AppFile**: objeto validado del fichero (`contracts/app-file-format.md`).
- **ImportPlan**: resultado puro de `planImport(file, current, limits, knownModels)`:
  - `app`: `{ exists, slug, differences: [campo…] }` y `sync`: `{ differs }`;
  - `operations`: lista de `{ key, status: 'add' | 'exists', differences?: [campo…], proposal, issues: [{ path, code }] }`;
  - `errors`: lista de `{ path, code }` bloqueantes; `canConfirm`: booleano.
- **ImportDecision**: lo que envía el formulario de confirmación (activa, modelo, respaldos, tope, margen por operación; motivo).

## Eventos de registro nuevos (`apps/events.ts`)

| Evento                   | Campos                                                                                                                                                            | Cuándo                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `apps.import.previewed`  | `appSlug`, `operations`, `newOperations`                                                                                                                          | Vista previa generada sin errores |
| `apps.import.rejected`   | `reason` (`invalid_json`, `unknown_field`, `too_large`, `too_many_operations`, `format_version`, `duplicate_key`, `model_unknown`, `ceiling`, `mode_unsupported`) | Fichero rechazado                 |
| `apps.import.confirmed`  | `appSlug`, `created`, `added`                                                                                                                                     | Importación aplicada              |
| `apps.export.downloaded` | `appSlug`, `operations`                                                                                                                                           | Exportación descargada            |

Nunca llevan el fichero, nombres de operaciones ni textos libres.
