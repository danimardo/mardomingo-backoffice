# Data Model: Rediseño de la interfaz web (dirección C)

**No hay modelo de datos**: sin tablas, migraciones, esquemas Zod ni cambios en los modelos de vista del servidor (RD-FR-28). Esta sección inventaría las «entidades» del cambio.

## Tokens (`src/lib/design-system/tokens.css`)

| Token                | Claro                                                             | Oscuro | Uso                                                                   |
| -------------------- | ----------------------------------------------------------------- | ------ | --------------------------------------------------------------------- |
| `--surface-selected` | `color-mix(in srgb, var(--interactive-primary) 10%, transparent)` | igual  | Opción seleccionada, enlace activo de la barra lateral, chip de atajo |
| `--border-warning`   | `color-mix(in srgb, var(--status-warning) 40%, transparent)`      | igual  | Borde del `Banner` de aviso                                           |

Se definen en el bloque claro, en el oscuro y en el bloque «Sistema» (`prefers-color-scheme`), como el resto de tokens.

## Componentes

| Componente                                 | Ubicación | Cambio                                         | Origen    | Test                         |
| ------------------------------------------ | --------- | ---------------------------------------------- | --------- | ---------------------------- |
| Button                                     | `ui/`     | Aspecto                                        | existente | actualizar                   |
| TextField, PasswordField, Select, Textarea | `ui/`     | Aspecto (altura 44 px, etiqueta, ayuda, error) | existente | actualizar                   |
| Checkbox, CheckboxGroup                    | `ui/`     | Casilla con marca                              | existente | actualizar + `forced-colors` |
| Banner, Notice                             | `ui/`     | Punto de color, borde de aviso                 | existente | actualizar                   |
| OptionGroup                                | `ui/`     | Tarjetas seleccionables                        | existente | actualizar                   |
| EmptyState                                 | `ui/`     | Compacto                                       | existente | actualizar                   |
| DataTable                                  | `ui/`     | Filas-tarjeta en móvil                         | existente | actualizar                   |
| PanelNav                                   | `layout/` | Barra de pestañas                              | existente | actualizar                   |
| AuthCard                                   | `layout/` | Ancho y paddings                               | existente | actualizar                   |
| FormGrid                                   | `ui/`     | Nuevo                                          | crear     | componente                   |
| PageHeader                                 | `layout/` | Nuevo                                          | crear     | componente                   |
| BalanceHero                                | `ui/`     | Nuevo                                          | crear     | componente + saldos extremos |
| StatCard                                   | `ui/`     | Nuevo                                          | promover  | componente                   |
| Chip                                       | `ui/`     | Nuevo                                          | promover  | componente                   |
| FilterBar                                  | `ui/`     | Nuevo                                          | promover  | componente + GET sin JS      |
| PackCard                                   | `ui/`     | Nuevo                                          | promover  | componente                   |
| IncludedList, StepList                     | `ui/`     | Nuevo                                          | crear     | componente                   |
| DetailList                                 | `ui/`     | Nuevo                                          | crear     | componente                   |
| SettingRow                                 | `ui/`     | Nuevo                                          | crear     | componente + sin JS          |
| AdminSidebar                               | `layout/` | Nuevo                                          | promover  | componente + `aria-current`  |
| LandingHero, FeatureGrid                   | `layout/` | Nuevo                                          | crear     | componente                   |
| Faq                                        | `ui/`     | Nuevo                                          | promover  | componente + sin JS          |
| LegalDocument                              | `ui/`     | Nuevo                                          | crear     | componente                   |

Tras la implementación, el nombre de clase es interno de cada componente (no se exige el prefijo `rc-`).

## Pantallas por lote

| Lote | Rutas                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L-C  | `/login`, `/registro`, `/recuperar`, `/recuperar/nueva`, `/verificar`, reenviar, `/email/confirmar`, `/autorizar`, `/autorizar/[id]`                                                                                                                                                                                                                                                                                                               |
| L-D  | `/panel`, `/panel/comprar`, `/panel/comprar/[id]`, `/panel/movimientos`, `/panel/consumo`, `/panel/facturas`, `/panel/sesiones`, `/panel/apps`, `/panel/bienvenida`, `/panel/perfil`, `/panel/perfil/borrar`                                                                                                                                                                                                                                       |
| L-E  | `/`, `/precios`, `/apps/[slug]`, `/terminos`, `/privacidad`, `/cookies`, `/uso-aceptable`, `/preferencias`, `/cuenta-borrada`                                                                                                                                                                                                                                                                                                                      |
| L-F  | `/admin`, `/admin/usuarios`, `/admin/usuarios/[userId]`, `/admin/usuarios/[userId]/ajuste`, `/admin/usuarios/[userId]/pagos/[paymentId]/reembolso`, `/admin/facturacion`, `/admin/estadisticas`, `/admin/apps`, `/admin/apps/[slug]`, `/admin/apps/[slug]/predeterminados` (+ `/copiar`), `/admin/apps/[slug]/operaciones/[key]`, `/admin/anuncios`, `/admin/legal`, `/admin/auditoria` (+ `/[entryId]`), `/admin/economia`, `/admin/protecciones` |

## Funcionalidades afectadas (solo aspecto)

`accounts`, `credits`, `purchases`, `billing`, `apps`, `legal`, `admin`, `usage`, `sessions`, `profile`: sus `+page.svelte` y componentes en `src/lib/components/<f>/` cambian de estructura; sus servicios, repositorios, esquemas y contratos **no** cambian.
