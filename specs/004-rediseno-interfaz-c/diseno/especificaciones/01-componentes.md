# Componentes del rediseño

La columna «Origen» dice cómo conseguirlo respetando el ADR 0009: los que existen en la app se **ajustan**; los que existen en `design-catalog/` se **promueven** (copiar, adaptar, `@promovido-de`, fila en ACTIVOS); los demás se **crean**. Las filas de ACTIVOS que haga falta añadir van como propuesta en `propuestas-cambio-formal/componentes-activos.propuesta.md` (no se editan sin aprobación).

Clases de referencia en `rediseno-c.css`. Las maquetas usan las mismas sin el prefijo (`card` = `rc-card`).

## A. Componentes existentes que cambian de aspecto

| Componente de la app       | Clases                                                    | Qué cambia                                                                                                              |
| -------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `Button`                   | `rc-btn`, `rc-p`, `rc-s`, `rc-g`, `rc-d`, `rc-sm`, `rc-w` | Primario con `--gradient-button-primary`; variantes secundaria, ghost y peligro; tamaño pequeño; ancho completo         |
| `TextField`, `Select`      | `rc-in`, `rc-f`, `rc-h`, `rc-er`                          | Altura 44 px, etiqueta encima, ayuda y error debajo; contraseña con botón «Mostrar» a la derecha (`rc-pw`)              |
| `Checkbox`                 | `rc-cb`                                                   | Casilla con el color de marca al marcar (ver principios §3)                                                             |
| `OptionGroup`              | `rc-opts`, `rc-opt`                                       | Opciones como tarjetas seleccionables en rejilla (preferencias de apariencia)                                           |
| `Banner`                   | `rc-bn`, `rc-er`, `rc-ok`, `rc-inf`                       | Punto de color + texto; tonos aviso, error, éxito e información                                                         |
| `DataTable`                | `rc-dt`                                                   | Tabla limpia en escritorio y filas-tarjeta en móvil (principios §5)                                                     |
| `EmptyState`               | `rc-empty`                                                | Más compacto, centrado, con acción opcional                                                                             |
| `PanelNav`                 | `rc-tabs`, `rc-tab`                                       | Barra de pestañas de cristal, activa con superficie elevada                                                             |
| `SiteHeader`, `SiteFooter` | `rc-pill`, `rc-ft`, `rc-seg`                              | Sin cambios de comportamiento. Los valores son los que ya tienen los tokens `--pill-*`; solo se comprueba que coinciden |

## B. Componentes nuevos o promovidos del catálogo

| Componente      | Clases                                               | Origen                                                                 | Para qué                                                                      |
| --------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `PageHeader`    | `rc-pgh`                                             | Crear (`layout/`)                                                      | Título + descripción a la izquierda, acciones a la derecha, envuelve en móvil |
| `FormGrid`      | `rc-fg`, `rc-c2`…`rc-c12`                            | Crear (`ui/`)                                                          | Rejilla de 12 columnas para formularios (principios §3)                       |
| `FilterBar`     | `rc-filt`                                            | Promover `FilterBar` del catálogo                                      | Filtros en una fila con formulario GET y botón «Aplicar»                      |
| `BalanceHero`   | `rc-hero`, `rc-big`, `rc-eur`, `rc-stats`, `rc-stat` | Crear (`ui/`), con `StatCard` del catálogo para las cifras secundarias | Tarjeta de saldo del panel. Es de los pocos usos de cristal permitidos        |
| `Chip`          | `rc-chip` + `rc-ok`/`rc-warn`/`rc-bad`/`rc-mut`      | Promover `Chip` o `Badge`                                              | Estados: bloqueada, activa, exige reaceptación, regalo                        |
| `PackCard`      | `rc-packs`, `rc-pack`, `rc-best`, `rc-rib`           | Promover `ProductCard`                                                 | Paquetes de créditos                                                          |
| `IncludedList`  | `rc-incl`                                            | Crear                                                                  | Lista de ventajas con punto de marca                                          |
| `StepList`      | `rc-steps`                                           | Crear                                                                  | Pasos numerados (bienvenida, cómo empezar)                                    |
| `SettingRow`    | `rc-set`, `rc-nm`, `rc-val`, `rc-go`, `rc-body`      | Crear sobre `<details>`                                                | Parámetro de administración plegable (Economía, Protecciones)                 |
| `AdminSidebar`  | `rc-sb`, `rc-adm`, `rc-grp`, `rc-si`                 | Promover `Sidebar`/`SidebarSection`/`SidebarItem`                      | Navegación de administración (propuesta D2)                                   |
| `LandingHero`   | `rc-land`, `rc-mock`, `rc-bar`                       | Crear (`layout/`)                                                      | Bloque de portada: cristal permitido                                          |
| `FeatureGrid`   | `rc-sec`, `rc-feat`, `rc-ic`                         | Crear                                                                  | «Bajo el capó»                                                                |
| `Faq`           | `rc-faq`                                             | Promover `Accordion` (o `<details>`)                                   | Preguntas frecuentes sin JS                                                   |
| `LegalDocument` | `rc-prose`                                           | Crear                                                                  | Texto legal sobre superficie opaca, anchura de lectura                        |

## C. Reglas de implementación comunes

1. Cada componente nuevo nace con test de componente y de accesibilidad (puerta de calidad del proyecto).
2. Los valores del CSS son referencia: se portan al bloque `<style>` del componente, usando solo tokens. Si un valor equivalente no existe como token, se registra en `tokens.propuesta.md` y mientras tanto se usa la expresión indicada en el CSS (`color-mix` sobre un token).
3. Ningún componente depende de `rc-` como nombre obligatorio: el agente puede renombrar clases a la convención del proyecto. Lo que no puede cambiar es el comportamiento y las medidas.
4. Objetivo táctil mínimo de 44 px en controles; en tablas y listas, el enlace de la fila ocupa toda la celda.
