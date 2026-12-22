# Contrato de interfaz: componentes y layouts del rediseño

No hay endpoints nuevos. Este contrato fija las API públicas de los componentes y el reparto de regiones, para que cada lote se pueda implementar y probar por separado. Los nombres de propiedades son la propuesta de partida; si el componente del catálogo obliga a cambiarlos, se anota en `tasks.md`.

## 1. Reglas comunes

- Svelte 5 con runes; propiedades tipadas; sin `as`; sin `$app/stores`.
- Solo tokens; sin colores literales ni paleta de Tailwind.
- Textos recibidos por propiedad o por `children`; los textos propios van en Paraglide (`messages/es.json`).
- Enlaces ya resueltos con `resolve()` por quien llama (como `Button` y `PanelNav`).
- Todo componente con estado visual define: foco visible, `forced-colors`, `prefers-contrast`, `prefers-reduced-motion` y, si usa cristal, `prefers-reduced-transparency`.

## 2. Componentes existentes: sin cambio de API

`Button`, `TextField`, `PasswordField`, `Select`, `Textarea`, `Checkbox`, `CheckboxGroup`, `Banner`, `Notice`, `OptionGroup`, `EmptyState`, `DataTable`, `PanelNav`, `AuthCard`, `ErrorSummary`, `Pagination`. Los tests de componente actuales pasan sin modificar su uso; solo cambia lo que midan del aspecto.

### Mapa de tonos de `Banner` y `Notice`

La propiedad `level` actual no se renombra. Mapa (T008, implementado):

| `Banner level`  | Tono de `Notice` | Rol ARIA | Aspecto                                                                        |
| --------------- | ---------------- | -------- | ------------------------------------------------------------------------------ |
| `info`          | `info`           | `status` | Fondo `--surface-selected`, borde `--border-default`, punto de marca           |
| `warning`       | `warning`        | `status` | Fondo `--color-warning-soft`, borde `--border-warning`, punto `--text-warning` |
| `critical`      | `danger`         | `alert`  | Fondo `--color-danger-soft`, borde `--color-danger`, punto `--text-danger`     |
| (solo `Notice`) | `success`        | `status` | Fondo `--color-success-soft`, punto `--text-success`                           |

El texto del nivel («Información», «Aviso», «Crítico») sigue delante del mensaje.

### Fronteras de componentes

`ui/` no importa `layout/`, el sistema de diseño ni las APIs del marco (`$app/*`). `layout/` solo importa `ui/`, Paraglide, apariencia, formato, `$app/*` y `svelte` (`tests/architecture/components.test.ts`). Todo componente que dependa de la ruta actual (`aria-current`) va en `layout/`.

## 3. Componentes nuevos (API de partida)

| Componente    | Propiedades                                                                        | Notas                                                                                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FormGrid      | `children`                                                                         | Rejilla de 12 columnas; el hijo declara su ancho con `data-span="2..12"` o un envoltorio `FormGrid.Cell` (decidido en T011: `data-span`, sin envoltorio por celda). En móvil, 2–4 → 6 y el resto → 12 |
| PageHeader    | `title`, `description?`, `actions?` (snippet)                                      | `h1` único por página; las acciones envuelven en móvil                                                                                                                                                |
| BalanceHero   | `amount` (ya formateado), `label`, `stats?` (lista de `{label, value}`), `action?` | Cristal permitido; cifra indivisible; no recalcula dinero                                                                                                                                             |
| StatCard      | `label`, `value`, `hint?`                                                          | Opaca                                                                                                                                                                                                 |
| Chip          | `tone: 'ok' \| 'warn' \| 'bad' \| 'muted'`, `children`                             | Texto siempre presente (no solo color)                                                                                                                                                                |
| FilterBar     | `action` (GET), `children`, `submitLabel`                                          | Formulario GET; botón «Aplicar»; envuelve en móvil                                                                                                                                                    |
| PackCard      | `title`, `price`, `credits`, `featured?`, `ribbon?`, `action`                      | «Más ventajoso» y «Comprar por {precio}» en Paraglide; con la compra desactivada se muestra el aviso actual                                                                                           |
| IncludedList  | `items: readonly string[]`                                                         | Punto de marca decorativo (`aria-hidden`)                                                                                                                                                             |
| StepList      | `steps: readonly { title; text }[]`                                                | `ol`                                                                                                                                                                                                  |
| DetailList    | `items: readonly { label; value; mono? }[]`                                        | `dl`; `mono` para valores técnicos con desplazamiento horizontal                                                                                                                                      |
| SettingRow    | `name`, `value`, `open?`, `children`                                               | `<details>`; `open` cuando la acción de esa fila devolvió error                                                                                                                                       |
| AdminSidebar  | `groups: readonly { label; links: readonly { href; label }[] }[]`, `label`         | Opaca; `aria-current="page"`; barra horizontal desplazable en móvil                                                                                                                                   |
| LandingHero   | `title`, `lead`, `actions` (snippet), `children?`                                  | Único cristal de la portada                                                                                                                                                                           |
| FeatureGrid   | `features: readonly { icon; title; text }[]`                                       | Iconos con `Icon`; textos reales de «Bajo el capó»                                                                                                                                                    |
| Faq           | `items: readonly { question; answer }[]`                                           | `<details>`; sin JavaScript; textos reales                                                                                                                                                            |
| LegalDocument | `title`, `version?`, `children`                                                    | Superficie opaca, ancho de lectura                                                                                                                                                                    |

## 4. Layouts

| Layout                       | Contrato                                                                                                                                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raíz (`+layout.svelte`)      | Sin cambios de regiones (UI-REG-001/002/003/006/007). Principal: `min(100%, 60rem)` por defecto, con un modificador de ancho por ruta mediante un atributo `data-` del `main` (T013a): `/admin/*` 78 rem, `/` 62 rem, `/precios` y `/apps/*` 56 rem |
| Panel                        | UI-REG-004 = `PanelNav`; UI-REG-005 con los avisos actuales                                                                                                                                                                                         |
| Administración               | UI-REG-004 = `AdminSidebar` (escritorio) / barra horizontal (móvil), elegido por la constante `ADMIN_NAV_STYLE` (`'sidebar' \| 'tabs'`); principal `min(100%, 78rem)` solo en `/admin/*`                                                            |
| Portada                      | Principal `min(100%, 62rem)`                                                                                                                                                                                                                        |
| Fichas públicas y `/precios` | Principal `min(100%, 56rem)`                                                                                                                                                                                                                        |

## 5. Garantías que prueban los tests

1. Ningún componente existente cambia su API (los tests de componente actuales compilan sin tocar el uso).
2. Cada componente nuevo se prueba en claro y oscuro (tokens), con teclado y con axe.
3. `DataTable` conserva `table > thead/tbody > tr > th/td` y cada `td` lleva `data-l`.
4. `BalanceHero` no desborda a 320 px con 0, 1.234,56 y 12.345.678,90.
5. `SettingRow` y `Faq` se pliegan y despliegan sin JavaScript; `SettingRow` llega abierta tras una acción fallida.
6. Con `ADMIN_NAV_STYLE = 'tabs'` el layout de administración renderiza `PanelNav` y todas las rutas siguen siendo alcanzables.
