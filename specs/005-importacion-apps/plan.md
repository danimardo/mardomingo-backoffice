# Implementation Plan: Importación y exportación de aplicaciones mediante un fichero JSON

**Branch**: `005-importacion-apps` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-importacion-apps/spec.md`

## Summary

El administrador sube en `/admin/apps` un fichero JSON de aplicación; el sistema lo valida con un esquema Zod estricto, calcula una **vista previa** contra el estado actual (app nueva o existente, operaciones «se añadirán» o «ya existen») y, al confirmar, crea de forma **atómica** la app (si no existe) y solo las operaciones que falten, con los valores de dinero que el administrador aprobó. Una acción de exportación descarga el JSON de una app en el mismo formato. La guía en Markdown y el JSON Schema se descargan desde el panel. **Sin estado en servidor entre la vista previa y la confirmación**: la confirmación reenvía el fichero ya normalizado y lo revalida entera (`research.md` D-03). Todo vive en `apps`, con la auditoría de `audit` y la lista de modelos de `ai` llegando por parámetro (`apps` no importa `ai`). Sin dependencias nuevas, sin migración, sin API pública nueva.

## Technical Context

**Language/Version**: TypeScript 5.x estricto sobre Node 24.21.0 (fijado; sin cambios).

**Primary Dependencies**: SvelteKit 2 + Svelte 5, Drizzle + `better-sqlite3`, Zod 4 (incluye `z.toJSONSchema`). **Sin dependencias nuevas**: el JSON Schema se genera con Zod.

**Storage**: SQLite. **Sin migración**: solo se escribe en `apps`, `app_operations` y la auditoría existentes. Cuatro claves nuevas en `settings` (límites del importador) con su valor por defecto sembrado; ver `data-model.md`.

**Testing**: Vitest (dominio del formato, vista previa y diferencias; integración con SQLite real para la importación atómica y la auditoría), `test:http` contra el build para la descarga de exportación, la guía y el esquema, Playwright para el flujo completo sin JavaScript y a11y. `pnpm test:trace` para `CA` → test.

**Target Platform**: contenedor Docker en Coolify, una instancia (ADR 0002), dominio único (ADR 0010).

**Project Type**: servicio web (monolito modular SvelteKit); esta funcionalidad es de administración (web), sin API `/api/v1`.

**Performance Goals**: validación y vista previa de un fichero de 50 operaciones en < 500 ms; importación en una sola transacción corta (< 200 ms).

**Constraints**: constitución III (admin, CSRF, validación en la frontera), XII (Zod estricto, sin campos desconocidos), I (dinero en enteros; nada de dinero sin decisión del administrador), XI (registro sin contenido del fichero), VIII (límites configurables), IX/XIII (accesibilidad, tokens, sin JavaScript crítico), IV (fronteras: `apps` no importa `ai`).

**Scale/Scope**: 1 formato versionado, 1 esquema Zod + JSON Schema generado, 2 rutas nuevas (`/admin/apps/importar`, `/admin/apps/[slug]/exportar`) más 2 de descarga (guía y esquema), 1 servicio de importación atómica, 4 ajustes nuevos, 4 eventos de registro, 1 guía.

## Constitution Check

_GATE: pasa antes de la Fase 0 y se revalida tras el diseño (Fase 1)._

| Principio                          | Evaluación                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Integridad del dinero           | **Cumple.** Los importes del fichero son enteros no negativos (µc, ppm, µUSD) y solo propuestas; el administrador los fija en la vista previa; una operación nunca nace activa con dinero sin haberlo visto. No toca saldo, reservas ni ledger.                                                                                   |
| II. Privacidad                     | **Cumple.** El fichero no contiene datos de personas (solo el correo de soporte de la app); no se guarda; la auditoría guarda claves de operación, no el fichero. La exportación excluye identificadores internos y datos de usuarios.                                                                                            |
| III. Seguridad                     | **Cumple.** Solo rol `admin` (`accessFor`), comprobación de origen de la web, validación estricta en la frontera, tamaño y número de operaciones acotados, JSON analizado con `JSON.parse` sin evaluación, sin escrituras antes de confirmar, confirmación revalidada completa (no se confía en lo que devuelve la vista previa). |
| IV. Monolito modular               | **Cumple** (ver Architecture Check): vive en `apps`; `audit` ya es anterior; la lista de modelos de `ai` llega por parámetro.                                                                                                                                                                                                     |
| V. Test-first                      | **Cumple.** Cada módulo nuevo lleva su prueba antes; cada `CA` → test; el dominio del formato y de las diferencias es puro y con cobertura del 100 %.                                                                                                                                                                             |
| VI. Contrato de API                | **No aplica.** No hay endpoint `/api/v1` nuevo; `docs/api` no cambia. Las rutas web nuevas se documentan en `contracts/web-routes.md`.                                                                                                                                                                                            |
| VII. Multi-app                     | **Cumple.** Es la herramienta para dar de alta apps sin literales de app en el código.                                                                                                                                                                                                                                            |
| VIII. Configurable sin redesplegar | **Cumple.** Tamaño máximo, operaciones máximas, tope de coste y margen máximo son ajustes (`settings`) con valor por defecto.                                                                                                                                                                                                     |
| IX/XIII. Accesibilidad y diseño    | **Cumple por diseño.** Pantalla con componentes del sistema de diseño, formularios nativos sin JavaScript, errores con ruta de campo, tokens, claro y oscuro; se verifica con axe y la matriz UX.                                                                                                                                 |
| X. Simplicidad operativa           | **Cumple.** Sin servicios, claves ni migración.                                                                                                                                                                                                                                                                                   |
| XI. Registro sin contenido         | **Cumple.** Eventos con `appSlug`, número de operaciones y `reason` de rechazo; nunca el fichero ni sus textos. Prueba específica.                                                                                                                                                                                                |
| XII. Validación en las fronteras   | **Cumple.** Esquema Zod `strictObject` del fichero reutilizando los esquemas de columnas JSON ya existentes (`ClientTypes`, `AppLinks`, `SyncSchema`, `Capabilities`, `OperationLimits`).                                                                                                                                         |

Resultado: sin violaciones. Revalidado tras la Fase 1: sin cambios. Decisiones del propietario del 2026-12-21: solo modo libre en la v1, modelos del catálogo conocido y topes por defecto de 250 créditos y 4 000 000 ppm.

## Architecture Check

- [x] Cumple la constitución sin violaciones injustificadas.
- [x] Cada fichero nuevo está en su ubicación (sección 7): lógica pura en `features/apps/domain/app-file/`, servicio en `features/apps/`, rutas y esquemas de formulario en `src/routes/(web)/admin/apps/`, ayuda de composición en `src/lib/server/web/`.
- [x] Aristas nuevas: **ninguna entre funcionalidades**. `apps` ya importa `audit` (sus altas auditan). La lista de modelos conocidos la calcula `ai` (`modelPricesOf`) y la pasa la **ruta** como parámetro, igual que hoy el estado público pasa precios a `pricing`.
- [x] Tablas nuevas: ninguna; `apps` sigue siendo dueña de `apps` y `app_operations`.
- [x] Las transacciones las abre `importApp` (servicio de `apps`) con `immediateTransaction`; sin `await` dentro.
- [x] Reutiliza lo que existe: esquemas Zod de `json-schemas.ts`, `operationRuleIssues`, `recordEntry`, `insertApp`/`insertOperation`, `createApp`/`createOperation` (se extrae su núcleo para usar la transacción), componentes `ui/` y `layout/`.
- [x] Cada abstracción nueva resuelve un problema concreto: `AppFile` (contrato del fichero), `planImport` (diferencias puras, testeables sin base de datos), `importApp` (atomicidad), `exportApp` (ida y vuelta).
- [x] Eventos nuevos en `events.ts` de `apps`.
- [x] Tests según `Historias.md` 15: dominio puro, integración con SQLite real, HTTP, E2E, a11y; `CA` → test.
- [x] Interfaz: componentes en `ui/`/`layout/` con tokens, `resolve()`, formularios nativos, estados de 16.6 y criterios UX-xx aplicables (`quickstart.md`).
- [x] Seguridad: autorización en cada acción y endpoint; validación en la frontera; los modelos de vista no incluyen identificadores internos.
- [x] Impacto en otras funcionalidades y en OpenAPI: ninguno en API. `ARCHITECTURE.md` §3 no cambia.
- [x] Reglas rotas: ninguna.

## Project Structure

### Documentation (this feature)

```text
specs/005-importacion-apps/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── app-file-format.md   # formato JSON versión 1 (fuente del esquema y de la guía)
│   └── web-routes.md        # rutas y acciones de la web
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
src/lib/server/features/apps/
├── domain/app-file/
│   ├── format.ts            # AppFile (Zod estricto), FORMAT_VERSION, límites
│   ├── plan.ts              # diferencias puras: fichero + estado actual → vista previa
│   ├── export.ts            # estado → AppFile (puro)
│   └── json-schema.ts       # JSON Schema generado con z.toJSONSchema
├── import-app.ts            # importApp: transacción única, auditoría, eventos
├── events.ts                # + apps.import.* y apps.export.*
└── index.ts                 # + exports públicos
src/lib/server/web/app-file.ts          # composición: lista de modelos conocidos, límites desde settings
src/routes/(web)/admin/apps/importar/   # +page.server.ts, +page.svelte (subir, vista previa, confirmar)
src/routes/(web)/admin/apps/importar/guia/+server.ts     # descarga de la guía
src/routes/(web)/admin/apps/importar/esquema/+server.ts  # descarga del JSON Schema
src/routes/(web)/admin/apps/[slug=appSlug]/exportar/+server.ts  # descarga del JSON de la app
docs/apps/guia-fichero-aplicacion.md    # guía para el agente de IA (se sirve con ?raw)
docs/apps/ejemplos/secretario.app.json  # ejemplo real (exportado y validado por test)
messages/es.json                        # textos nuevos
Historias.md                            # BE-FR-101 a 104 con CA, §13, versión y copia
```

**Structure Decision**: sin carpetas de nivel superior nuevas. El dominio es puro y sin I/O (cobertura del 100 %); la transacción, la auditoría y el registro viven en el servicio; las rutas solo leen el formulario y llaman al servicio.

## Orden de entrega

1. **Formato** (dominio puro): `AppFile`, límites, JSON Schema, diferencias. Sin base de datos.
2. **Importación atómica y exportación** (servicio): `importApp`, `exportApp`, auditoría, eventos, ajustes.
3. **Pantalla de importación** (subir → vista previa → confirmar), con y sin JavaScript.
4. **Exportación, guía y esquema** descargables; el ejemplo de Secretario.
5. **Cierre**: `Historias.md`, E2E, a11y, trazabilidad, informe.

## Complexity Tracking

Sin violaciones que justificar.
