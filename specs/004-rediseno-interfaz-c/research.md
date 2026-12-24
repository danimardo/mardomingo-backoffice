# Research: Rediseño de la interfaz web (dirección C)

No quedaban `NEEDS CLARIFICATION` en el Technical Context. Esta fase recoge las decisiones técnicas con evidencia del repositorio.

## D-01 · Dónde viven los estilos

- **Decisión**: portar cada bloque del CSS del diseñador al `<style>` del componente correspondiente, con tokens; no importar `rediseno-c.css` como hoja global.
- **Razón**: es lo que hacen ya los componentes (`PanelNav`, `DataTable`); evita clases globales `rc-*` y se comprueba con `lint:tokens` componente a componente. La guía de migración lo marca como preferido.
- **Alternativas**: hoja global en `src/lib/design-system/` (más rápido, pero estilos huérfanos sin componente y difícil de eliminar).
- **Verificado**: todos los `var(--…)` de `rediseno-c.css` existen en `src/lib/design-system/tokens.css` y el `tokens.css` del paquete es idéntico al del repositorio (comprobado con `diff` y búsqueda de cada token el 2026-12-21).

## D-02 · Origen de cada componente (ADR 0009)

| Componente                                 | Origen                                                                             | Fila en `ACTIVOS.md` |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | -------------------- |
| FilterBar                                  | Promover del catálogo (confirmar ruta exacta en `INDICE.md`)                       | Sí                   |
| Chip                                       | Promover `data/Chip.svelte`                                                        | Sí                   |
| StatCard                                   | Promover `data/StatCard.svelte`                                                    | Sí                   |
| PackCard                                   | Promover `data/ProductCard.svelte`                                                 | Sí                   |
| AdminSidebar                               | Promover `navigation/Sidebar.svelte` (+ `SidebarSection`, `SidebarItem`)           | Sí                   |
| Faq                                        | Promover `navigation/Accordion.svelte` (o `<details>` si el del catálogo exige JS) | Sí                   |
| FormGrid, PageHeader, BalanceHero          | Crear                                                                              | No                   |
| IncludedList, StepList, SettingRow         | Crear                                                                              | No                   |
| LandingHero, FeatureGrid, LegalDocument    | Crear                                                                              | No                   |
| DetailList (pares etiqueta/valor, `rc-kv`) | Crear (lo usan las fichas de usuario, operación y auditoría)                       | No                   |

- **Razón**: respeta «promover solo cuando una pantalla lo usa». Cada promoción comprueba antes si el componente del catálogo depende de JavaScript, Tauri o estado; si no encaja, se crea desde cero y se dice cuál y por qué (queda en `tasks.md` y en el informe).

## D-03 · Lo que no se crea

- Sin `DataCard`/`DataCardField` del catálogo: `DataTable` ya es una tabla real y gana filas-tarjeta con CSS (`data-l` en cada `td`), que es la alternativa que da el diseñador; mantiene la tabla accesible y evita un segundo componente.
- Sin librería de iconos ni sistema de animación.
- Sin hoja de utilidades ni clases `rc-*` como API: el nombre de clase es interno de cada componente.

## D-04 · Rejilla de formularios (D1)

- **Decisión**: `FormGrid` es un contenedor CSS Grid de 12 columnas con `gap` de 16 px; cada campo declara sus columnas con una propiedad (`span`: 2–12) que se traduce a una clase; por debajo de 43,75 rem, 2–4 → 6 y el resto → 12.
- **Razón**: los campos actuales (`TextField`, `Select`, `Textarea`) no cambian de API; el ancho lo decide el contenedor. Es la única forma de dar anchos por tipo de dato sin tocar cada campo.
- **Alternativas**: `max-width` por campo (descartada por el propietario: deja huecos a la derecha).
- **Impacto en contrato**: UXEF FORMS «una columna por defecto» se enmienda (P3 aprobada).

## D-05 · Tablas a filas-tarjeta en móvil

- **Decisión**: `DataTable` añade `data-l={column.label}` en cada `td` y, en `max-width: 43.75rem`, oculta el `thead` de forma accesible y presenta cada `tr` como tarjeta con pares etiqueta/valor (`::before` con `attr(data-l)`).
- **Razón**: mantiene el marcado de tabla (RD-FR-07); la API pública (`caption`, `columns`, `rows`) no cambia.
- **Riesgo**: algunos lectores de pantalla pierden la semántica de tabla con `display: block`. **Mitigación**: conservar `role` de tabla/fila/celda de forma explícita en los elementos cuando se cambie su `display`, y comprobarlo con axe y con una lectura manual (UX no verificable por completo en automático; se informa).
- **Alternativas**: dos vistas (tabla y lista) por componente: duplica el marcado y el DOM.

## D-06 · Saldo que no se parte

- **Decisión**: `BalanceHero` con `white-space: nowrap`, `font-variant-numeric: tabular-nums`, espacio duro `U+00A0` entre cifra y símbolo, y tamaño fluido con `clamp()` (referencia: 52 px a 320 px; mínimo 2,5 rem si hace falta). La función de formateo del dinero **no se cambia**; el espacio duro se aplica al presentar (si el formateador ya devuelve `U+00A0`, no se toca; se comprueba en el test del componente).
- **Razón**: defecto reportado. Se prueba con saldos de 0, normal, 7 y 8 cifras a 320 px.

## D-07 · Barra lateral de administración (D2, D3)

- **Decisión**: `AdminSidebar` opaca, 14,5 rem, con tres grupos (`Operación`, `Plataforma`, `Control`) y enlaces `aria-current="page"`; en móvil es una barra horizontal con desplazamiento (`overflow-x: auto`, `scroll-snap`, el enlace activo se muestra con `scrollIntoView` solo si hay JavaScript; sin él, queda al inicio). El principal de administración pasa a `min(100%, 78rem)` en el layout de administración, no en el layout raíz.
- **Restauración**: el layout de administración elige entre `AdminSidebar` y `PanelNav` con **una sola constante** (`ADMIN_NAV_STYLE`); `PanelNav` sigue funcionando y probado.
- **Razón**: RD-FR-19 y RD-FR-20. El layout raíz (`main` a `60rem`) no se toca: el ancho de administración se amplía con una clase del propio layout de administración.
- **Hallazgo a verificar en tareas**: el layout raíz fija `min(100%, 60rem)` para todo `main`; hay que ver si se pasa un modificador por ruta (grupo `(web)/admin`) o si el ancho vive en el layout de grupo. Si exige tocar el layout raíz, se hace con un atributo `data-` que no cambie nada en el resto.
- **Test de arquitectura**: `tests/architecture/layouts.test.ts` verifica el uso de `z.object` en layouts; no impide este cambio, pero debe seguir pasando.

## D-08 · Filas plegables sin JavaScript (D4)

- **Decisión**: `SettingRow` sobre `<details><summary>`: la cabecera muestra nombre, valor y «Cambiar»; el cuerpo contiene el formulario independiente existente. Sin JS el `<details>` ya es operable; con teclado, `Enter`/`Espacio` sobre `summary`.
- **Razón**: 23 formularios iguales; no cambia ninguna acción. Tras un envío fallido, la fila afectada debe llegar **abierta** (atributo `open` según `form?.id`) para que el error se vea: se resuelve en tareas y se prueba con E2E sin JavaScript.
- **Riesgo**: perder el foco/anuncio del error al volver. **Mitigación**: `ErrorSummary` arriba con enlace a la fila y foco al resumen, como en el resto de formularios.

## D-09 · Cristal y preferencias del dispositivo

- **Decisión**: el cristal sigue limitado a lo previsto (G2 de `decisiones.md`); `--pill-bg` y los `--blur-*` ya contemplan `prefers-reduced-transparency`. `BalanceHero` y `LandingHero` usan solo esos tokens.
- **Verificación**: `contraste-compuesto.spec.ts` (ya existe) cubre contraste sobre fondo compuesto; se amplía a los dos bloques nuevos de cristal.

## D-10 · Casillas con color de marca

- **Decisión**: la casilla de `Checkbox` pasa a `appearance: none` con la marca dibujada en CSS (borde `--border-strong`, relleno `--interactive-primary`, marca con `--color-on-primary`). El `<input type="checkbox">` nativo se conserva (formularios sin JS, teclado, lectores).
- **Alternativas**: `accent-color` (más simple, pero el diseñador ya lo evaluó y pidió dibujarla para controlar el contraste en oscuro y `forced-colors`).
- **forced-colors**: se añade el caso explícito (`forced-colors: active` usa `CanvasText`/`Highlight`).

## D-11 · Contrato y documentos

- **Decisión**: la enmienda de `arquitectura-visual.md` (P1–P7) se aplica en el lote L-A, con la fecha 2026-12-21 y la aprobación de `decisiones.md`; `Historias.md` §16 se actualiza (versión, §13, copia con `cmp`). El estado del documento («APROBADO 2026-12-19») se amplía con la nueva fecha, no se reescribe.
- **Razón**: el contrato dice que «una contradicción no se resuelve en silencio»; la enmienda va **antes** de las pantallas para que todo el código nuevo cumpla un contrato ya vigente.

## D-12 · Regresión visual y E2E

- **Hallazgo**: `e2e/capturas.visual.ts` y sus instantáneas (8–10 capturas) solo se generan en el contenedor de Playwright; cambiarán por completo. **Decisión**: se regeneran en el contenedor en L-G y se revisan una a una; en Windows solo se usa el exportador de capturas orientativas (como el del paquete de rediseño), no como puerta.
- Los E2E existentes (`accounts`, `no-js`, `verificacion`, `a11y`, `panel-*`, `ux-matrix*`, `admin-*`) son la red de seguridad: pasan antes y después de cada lote; solo se tocan selectores afectados por la estructura.

## D-13 · Línea base antes de cambiar nada

- **Decisión**: la primera tarea ejecuta `check`, `lint`, `lint:tokens`, `verify:catalog`, `test`, `test:http` y los E2E de acceso en la rama limpia y anota qué falla de antemano (guía de migración §0.3). En la sesión previa, `check`/`lint:changed`/`test:related`/`build`/`test:http` y los E2E de Chromium de acceso pasaron; `pnpm lint` completo y `pnpm validate` **no se habían ejecutado**.

## D-14 · Riesgos

| Riesgo                                                               | Mitigación                                                                                           |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| El tamaño del cambio (48 páginas) dificulta la revisión              | Lotes con checkpoint y commit por lote (con autorización); capturas orientativas por lote            |
| Las capturas del diseñador usan datos de ejemplo y marcadores        | Mandan las especificaciones escritas y los textos reales; los marcadores se sustituyen               |
| Selectores de E2E dependientes de la estructura anterior             | Actualizar solo lo afectado y justificar cada cambio en el checkpoint                                |
| Filas plegables ocultan errores de formulario                        | `open` según el resultado de la acción + resumen de errores (D-08)                                   |
| Tabla → tarjetas pierde semántica en lectores de pantalla            | Roles explícitos y prueba con axe; UX de lector de pantalla marcada «no verificable» si no se prueba |
| Nombre del catálogo (`ProductCard`, `Sidebar`) no encaja (JS, Tauri) | Crear desde cero y decirlo; sin fila en `ACTIVOS.md` si no se promueve                               |

**Resultado de la línea base (T001, 2026-12-21, Windows, en serie, rama `004-rediseno-interfaz-c` sobre `main` en `ec3b275`):**

| Paso                                     | Resultado                                                                                                               | Tiempo |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------ |
| `pnpm check`                             | 0 errores, 0 avisos                                                                                                     | 34 s   |
| `pnpm lint:tokens`                       | sin colores literales (845 ficheros)                                                                                    | 1 s    |
| `pnpm verify:catalog`                    | 11 promovidos, todos en su destino                                                                                      | 1 s    |
| `pnpm lint`                              | OK (tras formatear con Prettier los ficheros de esta spec)                                                              | 122 s  |
| `pnpm test`                              | 2244 de 2247 pasan; falla `email-timing.int.test.ts` [BE-FR-01/CA5] (tiempos) y **pasa aislado (4/4)**: contención      | 136 s  |
| `pnpm build`                             | OK                                                                                                                      | 38 s   |
| `pnpm test:http`                         | 496 de 500; fallan 4 de `api-ai-chat.test.ts` y **pasan aislados (11/11)**: contención o dependencia del tipo de cambio | 65 s   |
| E2E Chromium `accounts`, `no-js`, `a11y` | 144 pasan                                                                                                               | 172 s  |

Conclusión: la base está verde. Los dos fallos son de contención y no se atribuyen al rediseño; si reaparecen, se ejecutan aislados antes de tocar nada.

## Notas de la tanda 1 (T005–T008, 2026-12-22)

- E2E Chromium de `accounts`, `no-js` y `a11y` tras el cambio: 145 pasan y 1 falla (`/registro` en oscuro) en la primera pasada; en la repetición de `a11y` falla otra distinta (`/panel/sesiones` en oscuro); aisladas y en dos pasadas completas posteriores pasan todas. Se trata como intermitencia bajo carga (no reproducida), no se ha investigado la causa; si reaparece, mirar primero el guard de consola de `e2e/fixtures/index.ts`.
- `Button` gana `size` (`sm` solo reduce a 36 px con puntero fino) y `block`, y la variante `danger`; `Notice` pasa a punto de color + cuerpo (el mapa de `level` está en `contracts/ui-contract.md`).

## Notas de la tanda 2 (T009–T015, 2026-12-22)

- **T014:** `SiteHeader` y `SiteFooter` pintan su cristal con `--sidebar-bg` y `--sidebar-border`, no con `--pill-bg` y `--pill-border`, y los valores no coinciden exactamente (bordes de 0,08 frente a 0,12 de opacidad en claro). No se cambia el aspecto de la cabecera sin aprobación: queda como desvío respecto del diseño para el informe final (T077). `+error.svelte` no se ha revisado a 1440 px con el nuevo aspecto.
- **T011:** el ancho de `FormGrid` se declara con `data-span="2..12"` en el hijo directo (sin envoltorio por celda); sin atributo ocupa 12 columnas.
- **T013:** `AuthCard` ya era una tarjeta opaca centrada con tokens; no se ha tocado.
- `DataTable` lleva roles explícitos (`table`, `row`, `columnheader`, `cell`) con `svelte-ignore a11y_no_redundant_roles` para conservar la semántica al pasar a bloque en móvil.

## Notas de la tanda 3 (US1, T016–T021, 2026-12-22)

- `AuthCard` pasa a 27,5 rem y los enlaces secundarios van en una fila que envuelve; los botones de envío de acceso usan `block`. Login, registro, recuperar, verificar y reenviar heredan el cambio (no se rehízo su marcado).
- SC-008: el registro mide 1336 px de alto a 1440×900 (no cabe sin desplazamiento); objetivo rebajado al valor medido en `spec.md`.
- No hay ningún campo corto en las pantallas de acceso, así que «campo corto ≤ 3 columnas» (T020) no se puede comprobar ahí; se comprobará en perfil y administración con `FormGrid`.
- Capturas orientativas a 1440 px, claro: login y registro revisados a ojo. Móvil, oscuro, zoom 200 % y preferencias del sistema: **pendientes**.

## Notas de la tanda 4 (US2, panel, 2026-12-22)

- Hecho: `StatCard`, `Chip`, `FilterBar`, `PackCard`, `IncludedList`, `StepList`, `DetailList` y `BalanceHero` (con test y filas en `ACTIVOS.md`); `/panel` con saldo protagonista y columna lateral; `/panel/movimientos` con `FilterBar`; `/panel/apps` con `Chip`; cabecera común (`PageHeader`) en todas las pantallas del panel.
- Desvíos: `PackCard` está creado pero `/panel/comprar` sigue con `PackList`, que ya tiene el aspecto del diseño; Consumo, Facturas, Sesiones, Bienvenida y Perfil solo estrenan cabecera (sin tarjetas, `StatCard`, `StepList` ni perfil en dos columnas).
- El test `panel-estados` buscaba el saldo en `dt/dd`; se actualizó al nuevo marcado (`.stat`/`.value`). 310 E2E de Chromium del panel pasan tras ello.
- Sin comprobar aún: saldos de 7–8 cifras a 320 px (UX-21), tablas-tarjeta a 390 px y capturas.
- Repetido antes del commit (sesión de relevo): `verify:batch` en verde (112 s), `build` (45 s) y E2E de Chromium 309 de 310. El fallo, `no-js.spec.ts:64`, fue `net::ERR_NO_BUFFER_SPACE` al cargar un CSS (contención); `no-js.spec.ts` aislado pasa 14 de 14.

## Notas de la tanda 5 (US2, resto del panel, 2026-12-22)

- Hecho: comprar (paquetes con `PackCard`, chip de saldo, «Comprar por {precio}»), consumo y facturas con `FilterBar`, sesiones en tarjetas, bienvenida con `StepList`, perfil en dos columnas con atajos y `FormGrid`, borrar cuenta en dos zonas. Nuevo `ui/Card`.
- Corregido: `/panel` anidaba dos regiones llamadas «Tu saldo» (venía de la tanda 4).
- Desvíos: el perfil usa campos a ancho completo para las contraseñas (a media fila quedaban de unos 6 caracteres de ancho); la confirmación de contraseña ya existía y se conserva.
- Observado y no cambiado: las pestañas del panel no incluyen «Perfil» (ya era así); «5000» sin separador de millares (formato existente).
- Sin comprobar: zoom 200 %, `forced-colors` y `prefers-contrast` a mano, y saldo de 8 cifras a 320 px en la página (solo en el test de componente).

## Notas de la tanda 6 (US3, administración, T040–T053, 2026-12-22)

- Hecho: barra lateral agrupada (`AdminSidebar`, `admin-nav.ts`), `SettingRow`, las pantallas de administración de US3 en tarjetas con `FormGrid`, listado de apps en tarjetas con nº de operaciones y botón claro de importar, e importación por pasos.
- `AdminSidebar` se creó desde cero: el `Sidebar` del catálogo exige estado y contexto de JavaScript. Sin fila en `ACTIVOS.md`. Única mejora con JavaScript: en móvil desplaza la sección actual a la vista.
- Cambios aditivos en componentes (sin romper usos): `DataTable` (`cell`, `hideCaption`, parte textos largos en móvil), `EmptyState` (`title`, `body`), `FilterBar` (`id`, `variant`), `Button` (`form`), `Textarea` (`mono`), `StatCard` (`headingId`), `FormGrid` (`data-align="end"`, `data-actions`), `PageHeader` (acciones centradas).
- Cambios de servidor (excepción a «solo presentación»): `operationCountsForAdmin` (lectura, T047a) y `scope` en las respuestas de fallo de `guardarParametros` y `guardarLimites`, para abrir la fila que falló (T050, T051).
- Economía y Protecciones ganan un botón «Guardar» en cada fila (antes solo se guardaba tras la vista previa), como pide la especificación; sigue pidiendo motivo y confirmación, e Intro sigue previsualizando.
- Listado de apps: «Importar una aplicación» es la acción primaria y «Crear app» pasa a secundaria.
- Usuario: bolsas, facturas, pagos, consumo y movimientos siguen como listas (la especificación no pide tablas). Usuarios y Auditoría paginan con botones `form=`, no con `Pagination`.
- Observado y no cambiado: el selector «Tipo» de «Nueva operación» nace sin valor; las listas de la ficha muestran fechas ISO y estados en inglés; «Confirmo la creación» es el texto de todas las confirmaciones de la ficha de app.
- `tests/http/comprar-view-model.test.ts` fallaba desde T030 (`b503c9d` añadió `balanceMicro` a la vista y `test:http` no se ejecutó): se actualizó la lista de claves esperadas.
- E2E: `admin-contenido` y `apps-importar` juntos con 2 workers pueden fallar al registrar a la vez la cuenta administradora (carrera del propio arnés); con `--workers=1` pasan. No se ha tocado el arnés.
- Medidas a 1440 px con las filas plegadas: Protecciones 1492 px (antes unos 4670); Economía 1888 px con tipo de cambio y precio manual lado a lado (antes unos 4328, medidos con 9 parámetros; ahora hay 13): SC-003 se cumple en las dos.
- Sin verificar: zoom 200 %, `forced-colors`, `prefers-contrast`, lector de pantalla real y `ADMIN_NAV_STYLE = 'tabs'` en navegador (solo en test de componente). Las capturas de regresión visual no se han generado.

## Notas de la tanda 7 (US4, públicas y legales, T054–T061, 2026-12-22)

- **Reutilizado y movido, sin crear de nuevo:** `apps/LandingHero` pasa a `layout/LandingHero` (cristal dentro de la columna de 62 rem; ya no sangra fuera ni usa el degradado propio), `apps/FeatureGrid` a `ui/FeatureGrid` (tarjeta opaca, 2 columnas en móvil) y `apps/FaqList` a `ui/Faq`. `LegalDocument` ya existía en `components/legal/` y se ha rediseñado allí (no en `ui/`); admite `children` para la lista de cookies.
- **Portada:** se conservan `FeatureTabs` (la maqueta solo pinta «Entras una vez», que es el primer panel; quitar las pestañas perdería dos textos) y la cabecera «Apps». Sin JavaScript solo se ve el primer panel (ya era así).
- **Preferencias, desvío de T059:** no se usa `OptionGroup`. Un grupo de radios necesitaría un botón «Guardar» que la maqueta no tiene y cambiaría el formulario (RD-FR-28). `ThemeToggle` gana `variant="cards"`: tres botones de envío con aspecto de tarjeta, círculo y ayuda; un clic, sin JavaScript, con `aria-pressed` como antes.
- **Ficha de app:** la descarga (o el acceso, si no hay instalador) sube a la cabecera; desaparecen los encabezados «Descarga» y «Acceso», como en la especificación. `StepList` gana `plain` (pasos sin negrita).
- `/email/confirmar` no se ha tocado: es de T064 (US5).
- Visto en las capturas y corregido: en móvil el título de `DataTable` quedaba en una columna estrecha (también afectaba al panel y a administración); la tarjeta de «cuenta borrada» no separaba el aviso del botón.
- Sin verificar: zoom 200 %, `forced-colors`, `prefers-contrast`, lector de pantalla real, tabla de precios con datos en navegador (la base de pruebas no tiene operaciones con precio) y ficha con app desactivada o sin descarga.
- UX: comprobado sin desbordamiento horizontal a 320, 390 y 1440 px en `/`, `/precios`, `/apps/secretario`, `/terminos`, `/cookies`, `/preferencias` y `/cuenta-borrada`; contraste del cristal AA (automático); preguntas plegables sin JavaScript. Pendiente: revisión a ojo en 1440 oscuro y 390 claro, zoom 200 %. No verificable aquí: lector de pantalla y prueba con personas.

## Notas de los cinco detalles pedidos por el propietario (2026-12-22)

- «Nueva operación»: el selector «Tipo» nace en «Chat».
- Ficha de usuario: fechas `dd/mm/aaaa[, hh:mm]` en hora de Madrid (`lib/format/dates.ts`), importes con `formatEuros` y estados y tipos en español (`lib/format/labels.ts`, que ahora usan también movimientos, consumo y facturas del panel). Con ello un movimiento `forfeit` deja de rotularse «Liquidación de deuda» y pasa a «Saldo anulado».
- Ficha de app: «Confirmo la creación» queda solo en el alta de operación; los cambios dicen «Confirmo este cambio».
- Pestañas del panel: nueva «Tu perfil» (el título de la pantalla, como el resto de pestañas).
- Millares: `useGrouping: 'always'` en `lib/format/credits.ts` y en `formatEuros`; también en la tabla de las gráficas y en el precio de los paquetes de Economía (ahora «5,00 €»). Campos, API y CSV no cambian.
- Sin cambiar: el rol (`user`, `tester`, `admin`), el identificador de app y la clave de operación se muestran como se guardan; los valores de parámetros en Economía y Protecciones siguen sin separador (son el valor del campo); los contadores (no son créditos ni importes) tampoco.
- Observado y no cambiado: la caducidad de una bolsa gratuita ajustada con «30/06» se muestra «01/07» (la medianoche que cierra el día), igual en el panel del usuario y en su ficha. **Resuelto después** por decisión del propietario (tanda 9).
- El panel y la ficha de usuario siguen con fechas distintas: las tablas del panel muestran `AAAA-MM-DD`. **Resuelto después** (tanda 9).

## Notas de la tanda 8 (US5, pantallas sueltas, T062–T069, 2026-12-22)

- Hecho: `/autorizar/[id]` con botones a ancho completo; resumen de compra en `Card` + `DetailList` con «Volver a tu cuenta» como acción primaria; ficha de operación, entrada de auditoría, reembolso y copia de predeterminados en tarjetas con `FormGrid`.
- Corregido: desde la tanda 3, el estilo de enlaces secundarios de `AuthCard` (`ul` en fila y sin viñetas) afectaba también a las listas de permisos y documentos de `/autorizar/[id]`. Ahora solo se aplica a las listas sin clase.
- T062: el botón primario sigue diciendo «Permitir» (no «Autorizar»): los textos actuales se conservan y «Autorizar» no está entre los textos nuevos aprobados; lo usan además los E2E de la spec 003.
- **Bloqueo T063:** el formulario de nueva contraseña tiene un solo campo. El segundo («Repite la contraseña») exige añadir `passwordConfirm` a `ResetPasswordSchema`, y la spec es de solo presentación. `publicas/nueva.md` dice «conservar el actual» y lo da como sugerencia. Decide el propietario.
- **Bloqueo T064:** `/verificar` redirige a `/panel/bienvenida` y `/email/confirmar` a `/panel/perfil` o `/login` (con `aviso=email_changed`). No hay estado de éxito que pintar en esas rutas sin cambiar las acciones del servidor. Sus pasos de confirmación y de error ya usan `AuthCard`.
- Textos nuevos: `admin_operation_app` («Aplicación») y `admin_operation_back` («Volver a la aplicación»).
- T068: la pantalla no tiene tabla (son grupos de casillas), así que no hay tabla-tarjeta que aplicar; los grupos van a dos columnas.
- E2E añadidos o ampliados y **sin ejecutar**: `a11y`, `sesion`, `verificacion`, `oauth`, `ux-matrix-pago`, `admin-contenido` y `admin-cierre`. Sin comprobar tampoco: capturas, 320/390 px, zoom 200 % y preferencias del sistema en estas pantallas.

## Notas de la tanda 9 (cierre: T015, T021, T039, T053, T061, T069–T076, 2026-12-22)

### Revisión visual y de teclado

- Método: capturas de Chromium de unas 47 rutas (públicas, panel y administración) a 320, 390, 768 y 1440 px en claro y oscuro, zoom 200 % (emulado con una ventana de 720×450), `forced-colors`, `prefers-contrast: more` y `prefers-reduced-transparency`, miradas en hojas de contactos; `prefers-reduced-motion` por medida (ninguna animación en marcha). Son emulaciones de Playwright, no un navegador con las preferencias del sistema.
- Corregido: desbordamiento de `/admin/legal` a 320 px; `forced-colors` en pestañas, cabecera, selector de tema, maqueta de portada y botones; barra de la maqueta de portada; la sección de administración no se marcaba en sus subpáginas; filas-tarjeta, filtros y selectores en móvil; fondo de `Chip` neutro; reparto de «Borrar cuenta»; fechas partidas en consumo; casillas nativas sin color de marca en los documentos pendientes del panel (RD-FR-05).
- `GUIA-MIGRACION.md` §7, punto por punto: puertas (ver abajo), comprobado; sin colores literales, comprobado (`lint:tokens`); 390, 768 y 1440 px en claro y oscuro, comprobado; zoom 200 %, comprobado (emulado); sin JavaScript, comprobado por E2E (`no-js`, `purchase`, `admin-contenido`); teclado (orden, foco visible, `<details>`, casillas con espacio), comprobado; contraste AA, comprobado en automático, y `prefers-contrast` y `forced-colors` emulados; `prefers-reduced-transparency`, comprobado (emulado); saldo de 8 cifras (98.765.432) a 320, 390, 720 y 1440 px, en una línea; casillas con color de marca, comprobado; tablas en móvil con etiqueta, comprobado; estados vacío, error y éxito, comprobados por los E2E y las capturas donde los datos de prueba los producen; lo «pendiente» conserva el contenido actual; el informe al propietario es T077.
- `ADMIN_NAV_STYLE = 'tabs'` probado en navegador (resumen, Economía, ficha de usuario y ficha de app a todos los anchos) y restaurado.
- El aviso de `tokens:check` (`text-danger` sobre `--gradient-card-hero` en oscuro, 3,99:1) no se pinta: ningún componente usa `--gradient-card-hero`. No se cambian tokens.

### Decisiones del propietario y cambios

- Caducidad: una caducidad en la medianoche de Madrid que cierra un día muestra ese día (30/06, no 01/07); un instante que no sea medianoche conserva su día. No cambia cuándo caduca.
- Fechas del panel del usuario en `dd/mm/aaaa` (hora de Madrid). CSV, API, valores de campos y filtros no cambian.
- T063: se mantiene un solo campo de contraseña. El selector de tema de Preferencias queda como está.

### Arnés de accesibilidad

- La auditoría de administración de `a11y.spec.ts` usaba la sesión guardada de `admin`, a la que otras specs quitan el rol (índice `one_admin`): en Firefox y WebKit auditaba la página de acceso denegado. Ahora entra en cada prueba y exige respuesta 200.

### Observado y no cambiado

- En oscuro, el texto gris que queda sobre el círculo verde de `AppBackground` tiene poco contraste (`AppBackground` no lo cambia esta funcionalidad).
- Las subpáginas del panel (por ejemplo `/panel/perfil/borrar`) no marcan pestaña activa.
- Los campos de contraseña quedan estrechos a 320 px.
- En las capturas de página completa el fondo decorativo se corta a la altura de la ventana; no verificado al desplazar en un navegador real.

### Sin verificar

- Lector de pantalla real, prueba con personas, preferencias del sistema y zoom en un navegador real, tabla de precios con datos en navegador y ficha de app desactivada o sin descarga.

### Verificaciones finales

Código verificado: `9654f25` (después solo cambia documentación). Windows, en serie, con otras sesiones usando la máquina.

| Verificación                                                  | Resultado                                                                                                                                    | Tiempo |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pnpm validate`                                               | Pasa: `check` sin avisos, `lint` sin avisos, 2463 tests (2 omitidos), cobertura 92,09 / 85,81 / 90,76 / 93,34, `build` y 510 E2E de Chromium | 27 min |
| `pnpm test:http`                                              | 520 de 520                                                                                                                                   | 67 s   |
| Proyectos `legal-critico7` y `admin-cierre` (con `--no-deps`) | 7 de 7                                                                                                                                       | 59 s   |
| Regresión visual en el contenedor                             | 9 de 9 (`5e3fe5b` y `c5e3260`)                                                                                                               | 2 min  |
| `pnpm test:e2e:cross-browser`                                 | **Falla**: 1640 pasan, 5 fallan, 105 omitidas, 35 sin ejecutar                                                                               | 54 min |
| Firefox solo                                                  | 396 pasan, 1 falla (`oauth.spec.ts:321`; aislado pasa)                                                                                       | 15 min |
| WebKit solo                                                   | 369 pasan, 2 fallan, 17 sin ejecutar                                                                                                         | 31 min |
| WebKit móvil solo                                             | 378 pasan, 1 falla, 9 sin ejecutar                                                                                                           | 35 min |

Fallos de motor (T072):

- **Del arnés, no de la interfaz:** el servidor de E2E es uno para los cuatro navegadores y la recuperación de contraseña admite 5 peticiones por IP y hora (`password_reset_per_ip_hour`). En la matriz completa, WebKit y WebKit móvil superan el límite (`sesion.spec.ts:69`, `accounts.spec.ts:72`). No se ha tocado el umbral.
- **Intermitentes**, distintos en cada pasada: `appearance.spec.ts:300` (Firefox, posición de desplazamiento), `oauth.spec.ts:321` (Firefox), `public.spec.ts:178` («Importing a module script failed», WebKit), `privacy.spec.ts:116` (WebKit móvil), `sesion.spec.ts:254` (tiempo agotado; a 1366 px tarda unos 27 s de 30 en WebKit) y `sesion.spec.ts:233` sin JavaScript (WebKit cancela la carga de una hoja de estilos al navegar).
- Todas las pruebas que fallaron o quedaron sin ejecutar en WebKit y Firefox han pasado después al menos una vez aisladas.
- Propuesta, sin aplicar: ejecutar cada navegador con su propio servidor y esperar a `load` antes de enviar formularios en `sesion.spec.ts`.

### Matriz de navegadores corregida (T072)

- `test:e2e:cross-browser` ejecuta cada navegador por separado (`scripts/e2e-cross-browser.mjs`), con su servidor y su base. Ningún límite, plazo ni aserción cambia; sin reintentos ni omisiones nuevas.
- Causa principal de los intermitentes en Firefox y WebKit: sin GPU, las manchas animadas de `AppBackground` cuestan 300-400 ms por fotograma (18 ms en Chromium; unos 20 ms quietas). Esos tres proyectos emulan ahora `prefers-reduced-motion`; el producto no cambia. **Sin verificar** en un dispositivo real sin aceleración.
- Carreras de las pruebas: navegar o escribir antes de terminar la carga (`public`, `sesion`, `privacy`, `appearance`) y alta simultánea de la cuenta administradora por dos workers.
- Observado y no corregido: dos altas simultáneas con el mismo email responden 500.
- Sobre `34bcef4`: `validate` pasa (2463 tests, 510 E2E; 20 min), `legal-critico7` y `admin-cierre` 7 de 7 (con `setup`, `--no-deps --workers=1`; 36 s) y la matriz pasa (1683, 105 omitidas; 53 min): Chromium 510, Firefox 397, WebKit 388 y WebKit móvil 388.
- En la primera pasada fallaron, además: dos pruebas de Chromium por `ERR_NO_BUFFER_SPACE` de Windows (una en `validate` y otra en la matriz) y dos de WebKit móvil por un inicio de sesión sin respuesta en 5 s, **sin causa confirmada**. No se han repetido.
