---
description: 'Lista de tareas de la funcionalidad 004: rediseño de la interfaz web (dirección C)'
---

# Tasks: Rediseño de la interfaz web (dirección C)

**Input**: `specs/004-rediseno-interfaz-c/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/ui-contract.md`, `quickstart.md`, `diseno/`), `ARCHITECTURE.md`, constitución, `Historias.md` §16, ADR 0009 y `docs/ui/arquitectura-visual.md`.

**Tests**: obligatorios (constitución V). Cada componente nuevo o cambiado empieza por su test de componente. Las pantallas se protegen con los E2E existentes (red de seguridad) y se amplían donde el rediseño añade comportamiento.

**Organization**: por historia de usuario. Antes, una fase de base (contrato, tokens y componentes compartidos) que bloquea a todas.

## Format: `[ID] [P?] [Story] Descripción con ruta`

- **[P]**: paralelizable (ficheros distintos, sin depender de tareas incompletas).
- Historias: **US1** acceso (P1), **US2** panel con saldo protagonista (P1), **US3** administración (P2), **US4** públicas y legales (P3), **US5** pantallas sin diseño propio (P3).
- Referencias de diseño: cada pantalla tiene su especificación en `specs/004-rediseno-interfaz-c/diseno/especificaciones/<grupo>/<pantalla>.md` (se lee completa antes de tocarla) y su captura en el paquete del diseñador (`indice-pantallas.md`).

## Reglas transversales

- **Solo presentación.** No se tocan `+page.server.ts`, `+server.ts`, `features/**`, esquemas Zod, rutas ni contratos de API. Si una pantalla exige un dato que la vista no recibe, se para y se consulta (RD-FR-28).
- Solo tokens; sin colores literales ni paleta de Tailwind; iconos con `Icon`; textos en `messages/es.json` (Paraglide); enlaces con `resolve()`; filtros por GET; sin JavaScript crítico.
- Mantener las APIs públicas de los componentes existentes (`contracts/ui-contract.md` §2).
- Promover del catálogo **copiando y adaptando** (nunca importar), con `@promovido-de` en las primeras 20 líneas y la fila en `src/lib/design-catalog/ACTIVOS.md` el mismo día. Si el componente del catálogo no encaja, crearlo desde cero y anotar cuál y por qué.
- Valores de referencia del CSS del diseñador (`diseno/rediseno-c.css`): se portan al `<style>` del componente con la escala `--space-*` y `--radius-*` más cercana; los radios y espaciados del CSS son orientativos.
- Textos: se conservan los actuales de la web donde el paquete dice «pendiente» o usa marcadores («Función n», «Pregunta n de 5»). Textos nuevos que sí se crean: «Repite la contraseña» y su error (ya existen), «Más ventajoso», «Comprar por {precio}», ayudas de apariencia, nombres de grupos de la barra lateral (Operación, Plataforma, Control) y «Cambiar».
- **Test-first en pantallas:** antes de cambiar una pantalla, su E2E actual está en verde; los selectores y casos nuevos del E2E se escriben antes del cambio; el checkpoint de la historia confirma el resultado. En componentes, el test de componente va siempre primero.
- **Fronteras de componentes** (`tests/architecture/components.test.ts`): `ui/` no importa `layout/`, el sistema de diseño ni las APIs del marco (`$app/*`); `layout/` solo importa `ui/`, Paraglide, apariencia, formato, `$app/*` y `svelte`. Todo componente que use `$app/state` (por ejemplo `AdminSidebar`, `PanelNav`) va en `layout/`. Al promover un componente del catálogo, retirar sus imports del catálogo y de tokens locales. El test de arquitectura se ejecuta en cada checkpoint.
- **Estados:** en el checkpoint de cada historia, comprobar vacío, error, éxito y sin permiso (`00-principios.md` §8) en las pantallas con datos, e informarlos (RD-FR-09).
- **Referencias visuales:** las capturas y los HTML estáticos del diseñador viven en `D:\Downloads\mardomingo-rediseno-C-v2.zip` (fuente duradera; no borrar). Mandan las especificaciones escritas de `diseno/`.
- No ejecutar `check`, `lint` y tests a la vez. Nivel de lote: `pnpm verify:batch`. Anotar el tiempo de cada paso.
- **Sin commit sin autorización.** Un commit por lote verificado, con `git status` previo y sin ficheros ajenos. No declarar terminado lo no ejecutado.
- La regresión visual y sus instantáneas solo se generan en el contenedor oficial de Playwright; en Windows, solo capturas orientativas.

---

## Phase 1: Línea base y contrato

- [x] T001 Ejecutar la línea base en serie sobre la rama limpia (`pnpm check`, `pnpm lint`, `pnpm lint:tokens`, `pnpm verify:catalog`, `pnpm test`, `pnpm test:http`, `pnpm build` y los E2E de Chromium `e2e/accounts.spec.ts`, `e2e/no-js.spec.ts`, `e2e/a11y.spec.ts`); anotar tiempos y cualquier fallo previo en `specs/004-rediseno-interfaz-c/research.md` (sección D-13) para no atribuirlo al rediseño.
- [x] T002 Enmendar `docs/ui/arquitectura-visual.md` con las propuestas P1–P7 de `diseno/propuestas-cambio-formal/arquitectura-visual.propuesta.md`: §2 (UI-REG-004 con `AdminSidebar` en `/admin/*` y `PanelNav` en `/panel/*`; anchura del principal 60/78/62/56 rem), §3, §4 (reglas 1, 2, 6 y 7), §6 (quitar «no hay Sidebar») y la cabecera (añadir «Enmendado el 2026-12-21 con la aprobación del propietario, `specs/004-rediseno-interfaz-c/diseno/decisiones.md`»). Sin tocar el resto.
- [x] T003 [P] Enmendar `Historias.md` §16 (16.2, 16.3, 16.5, 16.9 y los `UX-xx` afectados) con las decisiones D1–D5, las reglas de formulario por tipo de dato, tablas-tarjeta, filas plegables, barra lateral y saldo indivisible; añadir los `CA` y `UX-xx` nuevos de esta funcionalidad (fijar aquí su numeración, siguiendo el siguiente número libre de cada serie) y su trazabilidad con `RD-FR-xx`; subir la «Versión del documento», añadir la decisión a §13 y copiar literalmente a `F:\Apps\secretario2\docs\v4-backend-spec.md` comprobando con `cmp` (`.claude/rules/documentos.md`).
- [x] T004 [P] Añadir `--surface-selected` y `--border-warning` a `src/lib/design-system/tokens.css` en el bloque claro, el oscuro y el bloque «Sistema» (`prefers-color-scheme`), con los valores de `data-model.md`; test en `src/lib/design-system/` (o el que ya compruebe los tokens) de que existen en los tres bloques; ejecutar `pnpm lint:tokens`.

## Phase 2: Foundational — componentes compartidos (bloquea las historias)

- [x] T005 [P] Test y restyling de `Checkbox` y `CheckboxGroup` en `src/lib/components/ui/Checkbox.svelte` y `CheckboxGroup.svelte`: `appearance: none`, borde `--border-strong`, relleno `--interactive-primary` al marcar, marca dibujada en CSS con `--color-on-primary`, foco visible, etiqueta clicable, caso `forced-colors`; actualizar `Checkbox.component.test.ts` y `CheckboxGroup.component.test.ts` (API sin cambios).
- [x] T006 [P] Test y restyling de `TextField`, `PasswordField`, `Select` y `Textarea` en `src/lib/components/ui/`: etiqueta encima, ayuda y error debajo con texto y color, asterisco en obligatorios, altura 44 px, botón «Mostrar» a la derecha en contraseña; actualizar sus `*.component.test.ts`.
- [x] T007 [P] Test y restyling de `Button` en `src/lib/components/ui/Button.svelte`: primario con `--gradient-button-primary`, secundario con borde, «ghost», peligro, tamaño pequeño y ancho completo (sin romper las propiedades actuales; si hace falta una propiedad nueva, se añade opcional); actualizar `Button.component.test.ts`.
- [x] T008 [P] Test y restyling de `Banner` y `Notice` en `src/lib/components/ui/` (punto de color + texto; tonos aviso con `--border-warning`, error, éxito e información) y de `ErrorSummary`; **sin renombrar la propiedad `level`**: definir y documentar en `contracts/ui-contract.md` el mapa de los `level` actuales (por ejemplo `critical`) a los tonos visuales; actualizar sus tests.
- [x] T009 [P] Test y restyling de `OptionGroup` (opciones como tarjetas seleccionables con `--surface-selected`) y `EmptyState` (compacto, centrado, con acción opcional) en `src/lib/components/ui/`; actualizar sus tests.
- [x] T010 Test primero y cambio de `DataTable` en `src/lib/components/ui/DataTable.svelte`: `data-l` con la etiqueta de la columna en cada `td`; en `max-width: 43.75rem` el `thead` se oculta de forma accesible y cada fila se muestra como tarjeta etiqueta/valor, conservando `role` explícito de tabla, fila y celda al cambiar `display`; cifras con `font-variant-numeric: tabular-nums`; API sin cambios; actualizar `DataTable.component.test.ts` con el caso móvil y axe.
- [x] T011 [P] Crear `FormGrid` en `src/lib/components/ui/FormGrid.svelte` con su test de componente (rejilla de 12 columnas, `gap` de 16 px, ancho por celda de 2 a 12, en móvil 2–4 → 6 y el resto → 12); decidir y documentar en `contracts/ui-contract.md` §3 si el ancho se declara con `data-span` o con un envoltorio de celda.
- [x] T012 [P] Crear `PageHeader` en `src/lib/components/layout/PageHeader.svelte` con su test (título `h1`, descripción, acciones que envuelven en móvil).
- [x] T013 [P] Restyling de `PanelNav` y `AuthCard` en `src/lib/components/layout/` (barra de pestañas de cristal con la activa elevada y `aria-current`; tarjeta de acceso opaca, UI-DEC-002); actualizar `PanelNav.component.test.ts` y `AuthCard.component.test.ts`.
- [x] T013a Ancho del principal por ruta (RD-FR-22, D3, D5): en `src/routes/+layout.svelte` (línea del `width: min(100%, 60rem)`) añadir un modificador de ancho por ruta que no cambie nada por defecto (60 rem): atributo `data-` en el `main` calculado desde la ruta (`/admin/*` → 78 rem, `/` → 62 rem, `/precios` y `/apps/*` → 56 rem), con test (componente de layout o E2E que mida el ancho) y comprobando que `tests/architecture/layouts.test.ts` sigue pasando. T042, T056 y T057 dependen de esta tarea.
- [x] T014 Comprobar `SiteHeader`, `SiteFooter`, `AccountMenu`, `+error.svelte` y `/logout`: verificar que los valores coinciden con los tokens `--pill-*` y que la página de error global se ve bien con el nuevo aspecto (sin cambios de comportamiento); anotar el resultado en `research.md`.
- [x] T015 Checkpoint de la base: `pnpm verify:batch`, `pnpm lint:tokens`, `pnpm verify:catalog` y E2E `e2e/a11y.spec.ts` en Chromium; revisar a mano con capturas orientativas (390 y 1440 px, claro y oscuro) que ninguna pantalla existente se ha roto con el nuevo aspecto de los componentes. (Cerrada el 2026-12-22 con la revisión visual de la tanda 9, research.md.)

---

## Phase 3: User Story 1 — Formularios y acceso (Priority: P1) 🎯 MVP

**Goal**: pantallas de acceso con campos a su ancho, casillas con color de marca y errores legibles.

**Independent Test**: recorrer las pantallas de acceso a 390, 768 y 1440 px, claro y oscuro, con y sin JavaScript (salvo el captcha).

- [x] T016 [US1] Rediseñar `/login` en `src/routes/(web)/(public)/login/+page.svelte` según `diseno/especificaciones/publicas/login.md` (AuthCard, email y contraseña con «Mostrar», botón primario de ancho completo, enlaces secundarios); mantener ids, nombres de campo y acción.
- [x] T017 [US1] Rediseñar `/registro` en `src/routes/(web)/(public)/registro/+page.svelte` y `src/lib/components/accounts/RegisterForm.svelte` según `publicas/registro.md`: email, contraseña, «Repite la contraseña», grupo «Documentos y edad» con las cuatro casillas separadas y compactas, línea de versión, captcha entre las casillas y el botón; conservar la carga de Turnstile en `onMount` y el reinicio tras error; actualizar `RegisterForm.component.test.ts`.
- [x] T018 [P] [US1] Rediseñar `/recuperar` (`recuperar/+page.svelte`) según `publicas/recuperar.md`.
- [x] T019 [P] [US1] Rediseñar `/verificar` y `/verificar/reenviar` (`verificar/+page.svelte`, `verificar/reenviar/+page.svelte`) según `publicas/verificar.md` y `publicas/reenviar.md`.
- [x] T020 [US1] Actualizar los selectores de `e2e/accounts.spec.ts`, `e2e/verificacion.spec.ts`, `e2e/no-js.spec.ts` y `e2e/outbox.ts` solo donde el cambio de estructura los rompa (anotar cada cambio y su motivo); añadir comprobaciones de ancho de campo (campo corto ≤ 3 columnas) y de casilla marcada con color de marca.
- [x] T021 [US1] Checkpoint de US1: `pnpm verify:batch`; E2E Chromium `accounts`, `no-js`, `verificacion`, `a11y` y `keyboard`; **medir si el registro cabe sin desplazamiento vertical a 1440×900 (SC-008) y anotar el valor real; si no cabe por el captcha, rebajar SC-008 al valor medido en `spec.md`**; capturas orientativas a 390/768/1440 px en claro y oscuro; zoom 200 %; `prefers-reduced-transparency`, `forced-colors` y `prefers-contrast`. Informar cada comprobación de UX como comprobado, pendiente, no verificable o no aplica. (Cerrada el 2026-12-22 con la revisión visual de la tanda 9, research.md.)

---

## Phase 4: User Story 2 — Panel con el saldo protagonista (Priority: P1)

**Goal**: panel con pestañas, resumen con bloque de saldo, tablas-tarjeta y estados vacíos compactos.

**Independent Test**: abrir cada pantalla del panel a 320, 390, 768 y 1440 px con saldos 0, normal y de 7–8 cifras, con y sin datos.

- [x] T022 [P] [US2] Crear `StatCard` promoviendo `src/lib/design-catalog/data/StatCard.svelte` a `src/lib/components/ui/StatCard.svelte` (adaptar, `@promovido-de data/StatCard.svelte`), con test de componente y fila en `src/lib/design-catalog/ACTIVOS.md`.
- [x] T023 [P] [US2] Crear `Chip` promoviendo `data/Chip.svelte` a `src/lib/components/ui/Chip.svelte` (tonos ok/warn/bad/muted, siempre con texto), con test y fila en `ACTIVOS.md`.
- [x] T024 [P] [US2] Crear `FilterBar` promoviendo el componente de filtros del catálogo (ruta exacta en `src/lib/design-catalog/INDICE.md`) a `src/lib/components/ui/FilterBar.svelte`: formulario GET en una fila que envuelve, botón «Aplicar»; test sin JavaScript y fila en `ACTIVOS.md`.
- [x] T025 [P] [US2] Crear `PackCard` promoviendo `data/ProductCard.svelte` a `src/lib/components/ui/PackCard.svelte` («Más ventajoso» y «Comprar por {precio}» en Paraglide), con test y fila en `ACTIVOS.md`.
- [x] T026 [P] [US2] Crear `IncludedList`, `StepList` y `DetailList` en `src/lib/components/ui/` con sus tests (`ol` y `dl`; `DetailList` con valores técnicos monoespaciados y desplazamiento horizontal).
- [x] T027 [US2] Test primero y creación de `BalanceHero` en `src/lib/components/ui/BalanceHero.svelte`: cristal con `--pill-bg`/`--glass-border`/`--blur-*`, cifra con `white-space: nowrap`, `tabular-nums`, espacio duro entre cifra y símbolo y tamaño fluido con `clamp()`; el importe llega ya formateado (no recalcula dinero); test a 320 px con «0,00 €», «1.234,56 €» y «12.345.678,90 €» (sin desbordar ni partir), y con `prefers-reduced-transparency`.
- [x] T028 [US2] Layout del panel `src/routes/(web)/panel/+layout.svelte`: pestañas con `PanelNav` rediseñado y los avisos actuales (UI-REG-005) con el nuevo `Banner`; sin cambios en `+layout.server.ts`.
- [x] T029 [US2] Rediseñar `/panel` (`panel/+page.svelte`) según `panel/resumen.md`: único `BalanceHero`, columna lateral de avisos y documentos pendientes en escritorio, estado vacío (`panel-resumen-vacio`).
- [x] T030 como desvío, falta usar PackCard) [US2] Rediseñar `/panel/comprar` (`panel/comprar/+page.svelte`) según `panel/comprar.md` con `PackCard`; conservar el aviso «Próximamente… todavía no está disponible para tu cuenta» cuando la compra esté desactivada.
- [x] T031 [P] [US2] Rediseñar `/panel/movimientos` (`movimientos/+page.svelte`) con `FilterBar`, `DataTable` y el estado vacío (`panel/movimientos.md`).
- [x] T032 [P] [US2] Rediseñar `/panel/consumo` (`consumo/+page.svelte`), conservando las columnas y los datos actuales (`panel/consumo.md`).
- [x] T033 [P] [US2] Rediseñar `/panel/facturas` (`facturas/+page.svelte`), conservando las columnas actuales (`panel/facturas.md`).
- [x] T034 [P] [US2] Rediseñar `/panel/sesiones` (`sesiones/+page.svelte`) con `StatCard` y tabla-tarjeta (`panel/sesiones.md`).
- [x] T035 [P] [US2] Rediseñar `/panel/apps` (`apps/+page.svelte`) con `Chip` para los estados (bloqueada, activa, exige reaceptación) (`panel/apps.md`).
- [x] T036 [P] [US2] Rediseñar `/panel/bienvenida` (`bienvenida/+page.svelte`) con `StepList` e `IncludedList` (`panel/bienvenida.md`).
- [x] T037 [US2] Rediseñar `/panel/perfil` (`perfil/+page.svelte`) en dos columnas con atajos, `FormGrid` y campos cortos en fila (`panel/perfil.md`); y `/panel/perfil/borrar` (`borrar/+page.svelte`, `panel/borrar.md`) con una sola acción de peligro.
- [x] T038 [US2] Actualizar selectores de `e2e/panel-a11y.spec.ts`, `e2e/panel-estados.spec.ts`, `e2e/purchase.spec.ts`, `e2e/sesion*.spec.ts` y `e2e/ux-matrix*.spec.ts` solo donde la estructura cambie; añadir E2E de saldo a 320 px y de tablas-tarjeta a 390 px.
- [x] T039 [US2] Checkpoint de US2: `pnpm verify:batch`; E2E Chromium del panel (a11y, estados, compra, sesión, ux-matrix); capturas orientativas claro/oscuro/móvil; zoom 200 %; saldos 0, normal y de 8 cifras a 320 px; informe de UX por criterio. (Cerrada el 2026-12-22 con la revisión visual de la tanda 9, research.md.)

---

## Phase 5: User Story 3 — Administración (Priority: P2)

**Goal**: barra lateral con tres grupos, pantallas con jerarquía, filas plegables en Economía y Protecciones.

**Independent Test**: recorrer las 14 pantallas de administración en escritorio y móvil, claro y oscuro; cambiar un parámetro de Economía y uno de Protecciones sin JavaScript.

- [x] T040 [US3] Crear `AdminSidebar` promoviendo `navigation/Sidebar.svelte` (+ `SidebarSection`, `SidebarItem`) a `src/lib/components/layout/AdminSidebar.svelte` (opaca, 14,5 rem, tres grupos, `aria-current="page"`, barra horizontal desplazable en móvil); test de componente y de a11y; fila en `ACTIVOS.md`. Si el del catálogo exige JavaScript o estado, crearlo desde cero y anotarlo.
- [x] T041 [P] [US3] Crear `SettingRow` en `src/lib/components/ui/SettingRow.svelte` sobre `<details>` (nombre, valor, «Cambiar» en Paraglide; llega abierta con `open` si la acción de esa fila devolvió error); test de componente y comprobación de que se pliega y despliega sin JavaScript.
- [x] T042 [US3] (depende de T013a) Layout de administración `src/routes/(web)/admin/+layout.svelte`: constante `ADMIN_NAV_STYLE` (`'sidebar' | 'tabs'`) y las constantes de grupos y enlaces junto al layout; con `'sidebar'`, `AdminSidebar` y principal `min(100%, 78rem)` solo en `/admin/*`; con `'tabs'`, `PanelNav` actual. Mantener el aviso de freno global, el enlace de alertas y `UnsavedChangesGuard`. Si el ancho exige tocar el layout raíz, hacerlo con un atributo `data-` que no cambie nada fuera de `/admin`; `tests/architecture/layouts.test.ts` debe seguir pasando.
- [x] T043 [US3] Test del layout de administración (componente o E2E): con `'sidebar'` aparecen los tres grupos y las 10 secciones; con `'tabs'` se renderiza `PanelNav` y todas las secciones son alcanzables (`contracts/ui-contract.md` §5.6).
- [x] T044 [P] [US3] Rediseñar `/admin` (resumen) con `StatCard` y tarjetas (`diseno/especificaciones/admin/resumen.md`).
- [x] T045 [P] [US3] Rediseñar `/admin/usuarios` (lista con `FilterBar` y `DataTable`, `admin/usuarios.md`) y la ficha `/admin/usuarios/[userId]` (con `DetailList` y `Chip`, `admin/usuario.md`) y la pantalla de ajuste `/admin/usuarios/[userId]/ajuste` (`admin/ajuste.md`) con `FormGrid`: importe y motivo en fila, casilla «Confirmo…» en las columnas restantes, una sola acción primaria.
- [x] T046 [P] [US3] Rediseñar `/admin/facturacion` (`admin/facturacion.md`), `/admin/estadisticas` (`admin/estadisticas.md`; conservar `ChartContainer`).
- [x] T047 [P] [US3] Rediseñar `/admin/apps`, la ficha `/admin/apps/[slug]` y la pantalla de predeterminados (`admin/apps.md`, `admin/app.md`, `admin/predet.md`).
- [x] T047a [P] [US3] Listado `/admin/apps` (`src/routes/(web)/admin/apps/+page.svelte`): sustituir la línea «nombre · estado» por una tarjeta por app (nombre, `slug` monoespaciado, `Chip` de estado, nº de operaciones y acciones «Abrir» y «Exportar»); estado vacío con `EmptyState`; el alta de una app («Nueva app») en una tarjeta aparte con `FormGrid` y los campos JSON en `Textarea` de varias líneas con su ejemplo. Pedido por el propietario el 2026-12-22 (el listado actual es pobre).
- [x] T047b [P] [US3] Importar app `/admin/apps/importar` (`importar/+page.svelte`): usar `FileField` (ya promovido en la rama `006-campo-fichero-importar`, `@promovido-de forms/FileUpload.svelte`), pasos 1/2/3 en tarjetas, vista previa con una tarjeta por operación (`FormGrid` para modelo, tope y margen; casilla «Activa al importar») y la documentación (guía y esquema) como botones secundarios. Sin cambiar nombres de campos ni acciones.
- [x] T048 [P] [US3] Rediseñar `/admin/anuncios` (`admin/anuncios.md`) y `/admin/legal` (`admin/legal.md`) con `FormGrid` según la tabla de anchos.
- [x] T049 [P] [US3] Rediseñar `/admin/auditoria` (lista con `FilterBar`, `admin/auditoria.md`).
- [x] T050 [US3] Rediseñar `/admin/economia` (`admin/economia.md`) con un `SettingRow` por parámetro y un formulario independiente por fila, conservando cada acción actual; la fila abre tras un error.
- [x] T051 [US3] Rediseñar `/admin/protecciones` (`admin/protecciones.md`) con `SettingRow`, igual que Economía.
- [x] T052 [US3] Actualizar `e2e/admin-account.ts`, `e2e/admin-cierre.spec.ts`, `e2e/admin-contenido.spec.ts` y los E2E de administración solo donde la estructura cambie; añadir E2E sin JavaScript para abrir una fila de Economía y una de Protecciones, cambiar un valor y provocar un error (fila abierta con mensaje), y para filtrar Usuarios, Auditoría y Facturación por GET.
- [x] T053 [US3] Checkpoint de US3: `pnpm verify:batch`, `pnpm test:http`, E2E Chromium de administración y `a11y`; comprobar a 1440 y 390 px, claro y oscuro; medir la altura de Economía y Protecciones con todas las filas plegadas (SC-003); probar `ADMIN_NAV_STYLE = 'tabs'`; informe de UX. (Cerrada el 2026-12-22 con la revisión visual de la tanda 9, research.md.)

---

## Phase 6: User Story 4 — Públicas y legales (Priority: P3)

**Goal**: portada, precios, fichas, legales, preferencias y cuenta borrada con el nuevo aspecto y los textos reales.

**Independent Test**: abrir cada página a 390, 768 y 1440 px, claro y oscuro; preguntas frecuentes plegables sin JavaScript.

- [x] T054 [P] [US4] Crear `LandingHero`, `FeatureGrid` y `LegalDocument` en `src/lib/components/{layout,ui}/` con sus tests (cristal solo en `LandingHero`; `LegalDocument` opaco y con ancho de lectura). (`LandingHero` en `layout/` y `FeatureGrid` en `ui/`, movidos desde `components/apps/`; `LegalDocument` se rediseña donde ya estaba, `components/legal/`)
- [x] T055 [P] [US4] Crear `Faq` promoviendo `navigation/Accordion.svelte` a `src/lib/components/ui/Faq.svelte` (sobre `<details>`, sin JavaScript), con test y fila en `ACTIVOS.md`.
- [x] T056 [US4] (depende de T013a) Rediseñar la portada `src/routes/(web)/(public)/+page.svelte` según `publicas/portada.md` con principal de hasta 62 rem, `LandingHero`, `FeatureGrid` y `Faq`; sustituir los marcadores del diseño por las 8 funciones y las 5 preguntas reales actuales. (se conservan las pestañas «Cuenta, Créditos, Apps»; ver research.md, tanda 7)
- [x] T057 [P] [US4] (depende de T013a) Rediseñar `/precios` (`precios/+page.svelte`, `publicas/precios.md`) y la ficha `/apps/[slug]` (`publicas/secretario.md`) con principal de hasta 56 rem, conservando columnas y datos actuales.
- [x] T058 [P] [US4] Rediseñar `/terminos`, `/privacidad`, `/cookies` y `/uso-aceptable` con `LegalDocument` y la plantilla de Términos (`publicas/legal.md`), conservando el contenido actual.
- [x] T059 [P] [US4] Rediseñar `/preferencias` (`preferencias/+page.svelte`, `publicas/preferencias.md`) con `OptionGroup` en tarjetas y las ayudas nuevas de apariencia en Paraglide; y `/cuenta-borrada` (`publicas/borrada.md`). (desvío: tarjetas de envío en `ThemeToggle`, no `OptionGroup`; ver research.md, tanda 7)
- [x] T060 [US4] Actualizar `e2e/public.spec.ts`, `e2e/appearance.spec.ts`, `e2e/legal-critico7.spec.ts` y `e2e/smoke.spec.ts` solo donde la estructura cambie; añadir la comprobación de que no queda ningún marcador («Función n», «Pregunta n de 5») y de que las preguntas se pliegan sin JavaScript. (cambian `public.spec.ts` y `contraste-compuesto.spec.ts`; los otros tres pasan sin cambios)
- [x] T061 [US4] Checkpoint de US4: `pnpm verify:batch`, E2E Chromium públicas y `a11y`; capturas orientativas; ampliar `e2e/contraste-compuesto.spec.ts` a `BalanceHero` y `LandingHero`; informe de UX. (Cerrada el 2026-12-22 con la revisión visual de la tanda 9, research.md.)

---

## Phase 7: User Story 5 — Pantallas sin diseño propio (Priority: P3)

**Goal**: las 8 pantallas sin captura coherentes con el resto, con su contenido actual.

**Independent Test**: abrir cada pantalla con datos de prueba y comprobar que conserva campos, textos y acciones con la plantilla indicada.

- [x] T062 [P] [US5] `/autorizar` y `/autorizar/[id]` con `AuthCard` opaca, acción primaria «Autorizar» y secundaria «Cancelar» (plantilla `publicas-autorizar`, `diseno/especificaciones/plantillas-sin-captura.md`); conservar el aviso de equipo y app y la comprobación de origen. (Hecho el 2026-12-22; se conserva el texto actual «Permitir», ver research.md tanda 7.)
- [ ] T063 [P] [US5] `/recuperar/nueva` con enlace válido: `AuthCard` con los dos campos de contraseña (plantilla `publicas-nueva`); el estado de enlace caducado usa la plantilla de error de `publicas-verificar`. (Pantalla y estado de error ya conformes; **falta el segundo campo**: exige cambiar el esquema Zod, ver research.md tanda 7.) **No aplica** (decisión del propietario, 2026-12-22): se mantiene un solo campo; el segundo exigiría cambiar el esquema del servidor.
- [ ] T064 [P] [US5] Estados de éxito de `/verificar` y `/email/confirmar`: `AuthCard` con `Banner` de éxito y enlace primario a `/login` o `/panel`. (**Bloqueada**: las acciones redirigen al tener éxito y no hay estado de éxito en estas rutas; ver research.md tanda 7.) **No aplica**: las acciones redirigen al tener éxito y no hay estado de éxito que pintar en estas rutas.
- [x] T065 [P] [US5] `/panel/comprar/[paymentId]` con una tarjeta de resumen (paquete, importe, créditos) y una acción primaria, sin cristal (`panel-comprar`). (Hecho el 2026-12-22.)
- [x] T066 [P] [US5] Detalle de operación de una app (`src/routes/(web)/admin/apps/[slug=appSlug]/operaciones/[key=operationKey]/+page.svelte`) y detalle de auditoría (`/admin/auditoria/[entryId]`): tarjeta de datos con `DetailList`, segunda tarjeta con tabla-tarjeta si procede, carga útil en `<pre>` monoespaciado con desplazamiento horizontal y enlace «Volver» (plantilla `admin-usuario`). (Hecho el 2026-12-22; ninguna de las dos fichas tiene tabla.)
- [x] T067 [P] [US5] Formulario de reembolso (`src/routes/(web)/admin/usuarios/[userId]/pagos/[paymentId]/reembolso/+page.svelte`): tarjeta con `FormGrid`, importe y motivo en fila si caben, casilla «Confirmo» antes del botón, una sola acción primaria (plantilla `admin-ajuste`). (Hecho el 2026-12-22.)
- [x] T068 [P] [US5] `/admin/apps/secretario/predeterminados/copiar`: `FormGrid` en tarjeta y la tabla actual con tabla-tarjeta (plantillas `admin-ajuste` + `admin-predet`). (Hecho el 2026-12-22; la pantalla no tiene tabla, sino grupos de casillas.)
- [x] T069 [US5] Actualizar o añadir E2E mínimos para cada una de las 8 pantallas (render con datos de prueba, campos y acciones intactos, axe en claro y oscuro) y checkpoint de US5: `pnpm verify:batch` y E2E Chromium afectados. (2026-12-22: E2E ejecutados; Chromium dentro de `validate` y `admin-cierre` aparte, en verde.)

---

## Phase 8: Polish y cierre

- [x] T070 `pnpm test:trace`: cubrir con test cada `CA`/`UX-xx` nuevo de `Historias.md` §16; corregir los que falten. (2026-12-22: 177 criterios, 153 cubiertos; los 24 sin test son BE-FR anteriores a esta funcionalidad, ningún `UX-xx`.)
- [x] T071 `pnpm validate` completo (`check`, `lint`, `test:coverage`, `build`, `test:e2e`) en serie, anotando tiempos; resolver cada fallo sin rebajar umbrales ni ocultarlo. (2026-12-22: en verde sobre `9654f25`; tiempos en research.md, tanda 9.)
- [x] T072 `pnpm test:e2e:cross-browser` (Chromium, Firefox, WebKit y WebKit móvil) y registrar los fallos de motor. (2026-12-22: ejecutado y registrado en research.md, tanda 9. **La matriz completa en una sola orden no pasa**.)
- [x] T073 Regresión visual: en el contenedor oficial de Playwright, regenerar las instantáneas de `e2e/capturas.visual.ts`, revisarlas una a una y confirmar que son las pantallas del rediseño. Si el contenedor no está disponible, indicarlo como **no verificado**. (2026-12-22: regeneradas en `mcr.microsoft.com/playwright:v1.64.0-noble`, las ocho revisadas una a una.)
- [x] T074 Verificación manual a 320, 390, 768 y 1440 px en claro y oscuro, zoom 200 %, `prefers-reduced-transparency`, `prefers-reduced-motion`, `prefers-contrast: more` y `forced-colors`, saldo de 8 cifras y teclado (orden de tabulación, `<details>` operables, casillas con espacio); anotar cada punto de `diseno/GUIA-MIGRACION.md` §7. (2026-12-22: comprobado con Playwright y emulación; resultado por punto en research.md, tanda 9.)
- [x] T075 Revisar los textos de Paraglide añadidos (`messages/es.json`) y que no quede ningún texto literal nuevo en `.svelte`; `pnpm lint:tokens` y `pnpm verify:catalog` sin fallos. (2026-12-22: sin textos literales nuevos; `lint:tokens` y `verify:catalog` en verde.)
- [x] T076 Comprobar `cmp Historias.md F:\Apps\secretario2\docs\v4-backend-spec.md` sin diferencias y que `diseno/propuestas-cambio-formal/` queda marcado como aplicado (nota en su `README.md`). (2026-12-22: `cmp` sin diferencias y nota en el `README.md`.)
- [ ] T077 Informe final al propietario (RD-FR-29): qué se hizo, qué no, qué queda verificado y las comprobaciones de UX como comprobado / pendiente / no verificable / no aplica; incluir los desvíos respecto al diseño (componentes del catálogo que no encajaron, anchos ajustados a la escala de tokens) y lo no verificable aquí (lector de pantalla real, prueba con personas, regresión visual fuera del contenedor).

---

## Dependencias y orden

- T013a (ancho por ruta) bloquea T042, T056 y T057.
- Phase 1 → Phase 2 → historias. T002–T004 son requisito de todo el código de pantallas (el contrato debe estar vigente antes).
- US1 y US2 son P1 e independientes tras la fase 2; US2 depende de `BalanceHero`, `FilterBar` y de `DataTable` (T010).
- US3 depende de T040–T042 y de `FilterBar`/`StatCard`/`DetailList` de US2 (T022, T024, T026).
- US4 y US5 dependen de la fase 2; US5 reutiliza `DetailList`, `FormGrid` y los layouts de US2/US3.
- La fase 8 al final, con todas las historias.

## Paralelismo

- Fase 2: T005–T009, T011, T012 y T013 en paralelo (ficheros distintos); T010 aparte por el riesgo de accesibilidad.
- US1: T018 y T019 en paralelo tras T016–T017.
- US2: T022–T026 en paralelo; luego T031–T036 en paralelo.
- US3: T044–T049 en paralelo tras T042.
- US4: T054, T055 y luego T057–T059 en paralelo.
- US5: T062–T068 en paralelo.

## Estrategia

- **MVP**: Fase 1 + Fase 2 + US1 (acceso). Es lo primero que ve cualquier persona y valida la base de componentes.
- Entrega incremental por checkpoint: cada historia cierra con su comprobación y, si el propietario lo autoriza, su commit. Todo se despliega junto al final (una sola entrega, `decisiones.md`).
- Si un componente del catálogo no encaja, se crea desde cero y se anota; no se retrasa la historia.
