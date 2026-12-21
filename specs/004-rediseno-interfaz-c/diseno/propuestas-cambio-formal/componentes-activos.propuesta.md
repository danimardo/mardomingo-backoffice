# Propuesta de cambios a `design-catalog-ACTIVOS.md`

**Estado: PENDIENTE DE APROBACIÓN.** Las reglas de promoción (ADR 0009) exigen una fila por componente promovido, con ruta de catálogo, destino, fecha y motivo. Mientras no se apruebe, el agente no edita el fichero; si `verify:catalog` falla por la falta de filas, debe informarlo en lugar de editarlo.

## Filas a añadir al promover (fecha: la del día de promoción)

| Componente del catálogo                                   | Destino                                       | Motivo                                                                                   |
| --------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| filters/FilterBar.svelte (ruta exacta: la del catálogo)   | src/lib/components/ui/FilterBar.svelte        | Filtros en una fila en Movimientos, Consumo, Facturas, Usuarios, Auditoría y Facturación |
| data/Chip.svelte o Badge                                  | src/lib/components/ui/Chip.svelte             | Estados (bloqueada, activa, exige reaceptación, regalo)                                  |
| cards/StatCard.svelte                                     | src/lib/components/ui/StatCard.svelte         | Cifras del saldo, sesiones y resumen de administración                                   |
| cards/ProductCard.svelte                                  | src/lib/components/ui/PackCard.svelte         | Paquetes de créditos                                                                     |
| navigation/Sidebar.svelte (+ SidebarSection, SidebarItem) | src/lib/components/layout/AdminSidebar.svelte | Navegación de administración (depende de P1)                                             |
| disclosure/Accordion.svelte                               | src/lib/components/ui/Faq.svelte              | Preguntas frecuentes de la portada                                                       |

Las rutas exactas de cada origen deben tomarse de `design-catalog-INDICE.md` (aquí se dan por familia porque el índice solo lista nombres). Si el agente prefiere crear alguno desde cero porque el del catálogo no encaja, debe decir cuál y por qué.

## Componentes sin origen en el catálogo (no llevan fila)

`PageHeader`, `FormGrid`, `BalanceHero`, `IncludedList`, `StepList`, `SettingRow`, `LandingHero`, `FeatureGrid`, `LegalDocument`. Se crean en `components/ui/` o `layout/` y pasan las comprobaciones desde el primer día.

## Componentes ya promovidos que cambian de aspecto

`Button`, `Checkbox`, `DataTable`, `EmptyState`, `Select`, `TextField`, `Banner`, `OptionGroup`, `Pagination`. No cambian de fila; solo de estilos.
