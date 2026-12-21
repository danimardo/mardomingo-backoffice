# Implementation Plan: Rediseño de la interfaz web (dirección C)

**Branch**: `004-rediseno-interfaz-c` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-rediseno-interfaz-c/spec.md`. Material de diseño versionado en `diseno/` (especificaciones por pantalla, `rediseno-c.css`, propuestas de cambio formal ya aprobadas en `diseno/decisiones.md`).

## Summary

Cambio **solo de presentación y estructura** de la interfaz (sin tocar rutas, acciones, validaciones, datos ni API). Se hace una sola entrega por capas, de dentro afuera: (1) contrato y tokens (enmienda de `arquitectura-visual.md`, dos tokens, `Historias.md` §16), (2) componentes del sistema de diseño (existentes que cambian de aspecto, nuevos y promovidos del catálogo), (3) pantallas por grupo en el orden del paquete —acceso, panel, públicas, administración—. El CSS del diseñador es referencia de valores: se porta al bloque `<style>` de cada componente con tokens, no se importa como hoja global. La barra lateral de administración se aísla en una sola rama del layout para poder restaurar `PanelNav` (RD-FR-20).

## Technical Context

**Language/Version**: TypeScript 5.x estricto, Svelte 5 (runes) y SvelteKit 2 sobre Node 24.21.0 (fijado; sin cambios).

**Primary Dependencies**: las existentes. **Sin dependencias nuevas** ni librerías de iconos; Poppins local. Textos con Paraglide; iconos con `Icon`; enlaces con `resolve()`.

**Storage**: N/A. Sin migraciones ni cambios de esquema.

**Testing**: Vitest (componente para cada componente nuevo o cambiado; `tests/architecture/components.test.ts` y `layouts.test.ts` deben seguir pasando), `test:http`, Playwright (acceso, panel, admin, `no-js`, `a11y`, `panel-a11y`, `keyboard`, `ux-matrix*`), `lint:tokens`, `verify:catalog`. La regresión visual (`capturas.visual.ts`) **solo en el contenedor oficial de Playwright** y sus referencias se regeneran allí, no en Windows.

**Target Platform**: web SvelteKit en Docker/Coolify, un solo dominio (ADR 0010).

**Project Type**: servicio web (monolito modular); este cambio vive solo en `src/lib/design-system/`, `src/lib/components/{ui,layout,<f>}/`, `src/routes/**/+page.svelte` y `+layout.svelte`, y en `docs/ui/` e `Historias.md`.

**Performance Goals**: sin regresión del rendimiento percibido (principio XIII): sin imágenes nuevas, sin JavaScript nuevo salvo el ya existente; el cristal se limita a lo previsto.

**Constraints**: constitución IX y XIII (WCAG 2.2 AA, solo tokens, regiones del contrato, una acción primaria), UXEF 1.0.0, ADR 0009 (promover copiando, nunca importar del catálogo), sin JavaScript crítico (salvo captcha), 320/390/768/1440 px, claro/oscuro, zoom 200 %, `prefers-*`.

**Scale/Scope**: 48 páginas (`+page.svelte`), 3 layouts (raíz, panel, admin), 9 componentes existentes que cambian de aspecto, 6 promovidos del catálogo, 9 nuevos, 2 tokens, 1 contrato visual, 1 sección de `Historias.md`.

## Constitution Check

_GATE: pasa antes de la Fase 0 y se revalida tras el diseño (Fase 1)._

| Principio                          | Evaluación                                                                                                                                                                                                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Integridad del dinero           | **No aplica.** Solo cambia cómo se muestran saldo e importes; el formateo y los cálculos no se tocan (se vigilan con los tests existentes).                                                                                                                                                                |
| II. Privacidad                     | **No aplica.** Sin datos nuevos ni registro nuevo.                                                                                                                                                                                                                                                         |
| III. Seguridad                     | **Cumple.** Sin cambios en acciones, autorización ni CSP; las filas plegables conservan un formulario independiente con la misma acción y la comprobación de origen. El captcha del registro no se toca.                                                                                                    |
| IV. Monolito modular               | **Cumple.** Sin aristas nuevas entre funcionalidades (ver Architecture Check).                                                                                                                                                                                                                              |
| V. Test-first                      | **Cumple.** Cada componente nuevo o cambiado lleva test de componente antes del código; los E2E existentes son la red de seguridad de las pantallas; se actualizan solo los selectores que cambien por estructura.                                                                                          |
| VI. Contrato de API                | **No aplica.** Sin cambios en `docs/api/` ni OpenAPI.                                                                                                                                                                                                                                                      |
| VII. Multi-app                     | **Cumple.** Sin literales de app nuevos; las pantallas de apps siguen parametrizadas.                                                                                                                                                                                                                      |
| VIII. Configurable                 | **No aplica.**                                                                                                                                                                                                                                                                                              |
| IX. Accesibilidad / XIII. Diseño   | **Cumple, y es el núcleo del cambio.** Solo tokens; `--surface-selected` y `--border-warning` se añaden al sistema antes de usarlos; contrato `arquitectura-visual.md` enmendado con aprobación explícita del propietario (`diseno/decisiones.md`); componentes promovidos con su fila en `ACTIVOS.md`. |
| X. Simplicidad operativa           | **Cumple.** Sin servicios ni dependencias.                                                                                                                                                                                                                                                                  |
| XI. Registro sin contenido         | **Cumple.** Sin eventos nuevos.                                                                                                                                                                                                                                                                             |
| XII. Validación en las fronteras   | **Cumple.** Sin cambios; los esquemas no se tocan.                                                                                                                                                                                                                                                          |

Resultado: sin violaciones, con una **enmienda aprobada del contrato visual** (no de la constitución): el principio XIII remite a `arquitectura-visual.md` y §7 de ese documento permite cambiarlo con aprobación del propietario, que consta en `diseno/decisiones.md`. Revalidado tras la Fase 1: sin cambios.

## Architecture Check

- [x] Cumple la constitución sin violaciones injustificadas.
- [x] Cada fichero nuevo está en su ubicación (sección 7): componentes en `src/lib/components/{ui,layout}/` y, si son de una funcionalidad, en `src/lib/components/<f>/`; sin ficheros nuevos en `server/`.
- [x] Aristas nuevas entre funcionalidades: **ninguna**. Los `+page.server.ts` no se modifican salvo que una pantalla necesite exponer a la vista un dato ya existente (se anota en tareas y no añade imports).
- [x] Tablas nuevas: ninguna.
- [x] Transacciones: sin cambios.
- [x] Reutiliza lo que existe antes de crear (`ui/`, `layout/`, catálogo): ver `research.md` D-02 (tabla componente → origen) y D-03 (qué se rechaza crear).
- [x] Cada abstracción nueva resuelve un problema concreto: `FormGrid` (defecto de campos anchos), `BalanceHero` (saldo que se parte), `SettingRow` (pantallas de 4 000 px), `AdminSidebar` (diez pestañas en dos filas). Ningún envoltorio genérico sin pantalla que lo use (ADR 0009, regla 1).
- [x] Eventos nuevos: ninguno.
- [x] Estrategia de tests: `Historias.md` 15 (lotes y niveles); se añaden `CA`/`UX` nuevos en `Historias.md` §16 y se trazan con `pnpm test:trace`.
- [x] Interfaz: componentes con tokens, `resolve()`, filtros por GET, nada crítico depende de JavaScript, estados de 16.6 y criterios UX-xx aplicables identificados en `quickstart.md`.
- [x] Seguridad: las acciones y su autorización no cambian; los modelos de vista no ganan campos internos.
- [x] Impacto en otras funcionalidades y en OpenAPI: ninguno en API; todas las funcionalidades con interfaz cambian de aspecto (lista en `data-model.md`).
- [x] Reglas rotas: ninguna; solo se enmienda el contrato visual con aprobación.

## Project Structure

### Documentation (this feature)

```text
specs/004-rediseno-interfaz-c/
├── plan.md              # Este fichero
├── research.md          # Fase 0: decisiones técnicas del rediseño
├── data-model.md        # Fase 1: inventario de componentes, tokens y pantallas (no hay datos)
├── quickstart.md        # Fase 1: guía de validación por lote
├── contracts/
│   └── ui-contract.md   # Fase 1: API pública de los componentes y contrato de layouts
├── diseno/              # Material del diseñador (versionado)
├── checklists/requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
docs/ui/arquitectura-visual.md            # enmienda aprobada (§2, §3, §4, §6)
Historias.md                              # §16 y §13; copia literal a F:\Apps\secretario2\docs\v4-backend-spec.md
src/lib/design-system/tokens.css          # + --surface-selected, --border-warning (claro, oscuro y bloque «Sistema»)
src/lib/design-catalog/ACTIVOS.md         # + una fila por componente promovido
src/lib/components/ui/                    # existentes que cambian de aspecto; nuevos: FormGrid, Chip, StatCard,
                                          #   BalanceHero, PackCard, IncludedList, StepList, SettingRow, FilterBar,
                                          #   Faq, DetailList (pares etiqueta/valor), LegalDocument
src/lib/components/layout/                # PanelNav (aspecto), PageHeader, AdminSidebar, LandingHero, FeatureGrid
src/routes/(web)/(public)/**              # acceso y públicas
src/routes/(web)/panel/**                 # panel
src/routes/(web)/admin/**                 # administración (+layout.svelte con la rama barra lateral / PanelNav)
e2e/, tests/                              # selectores y casos nuevos
```

**Structure Decision**: sin carpetas nuevas de nivel superior. Los estilos viven en el `<style>` de cada componente (preferido por la guía del diseñador); no se crea una hoja global `rediseno-c.css` en la app. La única constante compartida nueva es la de la navegación de administración (grupos y enlaces), junto al layout de administración.

## Orden de entrega (lotes)

Una sola rama y una sola entrega, con un checkpoint por lote (`verify:batch`):

1. **L-A Contrato y tokens**: enmienda de `arquitectura-visual.md`, dos tokens, `Historias.md` §16/§13 y copia, filas de `ACTIVOS.md` según se promueve.
2. **L-B Componentes base**: `Button`, `TextField`/`PasswordField`/`Select`/`Textarea`, `Checkbox`/`CheckboxGroup`, `Banner`, `OptionGroup`, `EmptyState`, `DataTable` (filas-tarjeta), `PanelNav`; nuevos `FormGrid`, `PageHeader`.
3. **L-C Acceso**: login, registro, recuperar, nueva contraseña, verificar, reenviar, confirmar email, autorizar (+ `/autorizar/[id]`).
4. **L-D Panel**: `BalanceHero`, `StatCard`, `FilterBar`, `Chip`, `PackCard`, `IncludedList`, `StepList`; resumen, comprar (+ detalle), movimientos, consumo, facturas, sesiones, apps, bienvenida, perfil, borrar.
5. **L-E Públicas**: `LandingHero`, `FeatureGrid`, `Faq`, `LegalDocument`; portada, precios, ficha de app, legales, preferencias, cuenta borrada.
6. **L-F Administración**: `AdminSidebar`, `SettingRow`, `DetailList`; layout con la rama barra lateral / `PanelNav`; las 14 pantallas y las plantillas (detalle de operación y de auditoría, reembolso, predeterminados/copiar).
7. **L-G Cierre**: E2E completos y cross-browser, regresión visual en contenedor, matriz UX, informe final (RD-FR-29).

## Complexity Tracking

Sin violaciones que justificar.
