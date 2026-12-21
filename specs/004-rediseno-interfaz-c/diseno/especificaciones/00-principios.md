# Principios del rediseño (dirección C)

Estas reglas valen para todas las pantallas. Cada especificación de pantalla las da por sabidas y solo cuenta lo propio.

## 1. Qué problema resuelve

El dueño detectó cuatro defectos en la web actual. Cada uno tiene aquí una regla concreta:

| Defecto observado                             | Regla que lo corrige                   |
| --------------------------------------------- | -------------------------------------- |
| Campos demasiado anchos para su contenido     | §3 «Anchos de campo por tipo de dato»  |
| Cosas que no entran o ocupan pantalla de más  | §4 «Compacidad» y §5 «Tablas en móvil» |
| Casillas sin el color de marca                | §3 «Casillas»                          |
| Saldo «0,00 €» partido en vertical en móvil   | §6 «Cifras que no se parten»           |
| Administración en texto plano y sin jerarquía | Pantallas de `admin/` y §7             |

## 2. Identidad (no cambia)

Verde salvia como color de marca, Poppins, cristal con función. Lo que cambia es la **estructura**: cómo se reparte la información, no cómo se llama el color.

- Solo tokens de `tokens.css`. Ni colores literales ni paleta de Tailwind. Si falta un token, se propone (ver `propuestas-cambio-formal/tokens.propuesta.md`).
- Iconos solo con el componente `Icon`. Textos con Paraglide. Enlaces con `resolve()`.
- Tema claro, oscuro y «Sistema» por los tokens; no se escribe ningún estilo por tema.
- Preferencias del dispositivo: `prefers-reduced-transparency` (el cristal pasa a sólido porque `--pill-bg` y los `--blur-*` ya lo prevén), `prefers-reduced-motion`, `prefers-contrast`, `forced-colors`.
- Todo funciona **sin JavaScript** (acciones de formulario; filtros con formulario GET; las filas plegables usan `<details>`). Solo el captcha del registro necesita JS.

## 3. Formularios

**Rejilla de 12 columnas** (`rc-fg`) con huecos de 16 px. Cada campo ocupa las columnas que pide su contenido. En móvil (≤ 43,75 rem) los de 2 a 4 columnas pasan a 6 y el resto a 12.

### Anchos de campo por tipo de dato

| Dato                                                             | Columnas                                                | Motivo                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| Fecha, importe, cantidad, código postal, país, versión, créditos | 2–3                                                     | Caben en pocos caracteres                  |
| Email, contraseña, NIF, tipo, ciudad, app, orden                 | 4–6                                                     | Longitud media                             |
| Nombre, dirección, enlace, mensaje, descripción                  | 12                                                      | Longitud abierta                           |
| Motivo (administración)                                          | 8, con la casilla «Confirmo…» en las 4 restantes        | Se rellena siempre junto a la confirmación |
| JSON o Markdown                                                  | `textarea` de 6 o 12 columnas, tipografía `--font-mono` | Contenido técnico                          |

Cada campo: etiqueta visible **encima**, ayuda debajo (`rc-h`), error debajo en texto y color (`rc-er`), nunca solo color. Altura de control 44 px (objetivo táctil). Asterisco en obligatorios.

### Casillas (`rc-cb`)

Casilla propia con `appearance:none`: borde `--border-strong`, al marcar relleno `--interactive-primary` y marca dibujada en CSS con `--color-on-primary`. Esto corrige las casillas sin color de marca. Foco visible con `outline`. La etiqueta forma parte del área clicable.

### Botones

Una sola acción primaria por pantalla (`rc-btn rc-p`, `--gradient-button-primary`). Secundario con borde, «ghost» para acciones terciarias, peligro (`rc-d`) solo para borrados. `rc-w` hace el botón de ancho completo en tarjetas estrechas (login, registro, recuperar).

## 4. Compacidad

- Tarjetas con relleno de 24 px (20 px las de apoyo `rc-t`). Separación vertical entre bloques de 20 px.
- Los formularios largos se agrupan en tarjetas por propósito, no en una columna infinita.
- Las zonas con muchas opciones repetidas (Economía, Protecciones) se pliegan en filas `rc-set` (nombre, valor, «Cambiar»).
- Filtros en una sola fila que envuelve (`rc-filt`), no apilados.

## 5. Tablas en móvil

`rc-dt` es una tabla en escritorio. En móvil (≤ 43,75 rem) el `thead` se oculta y cada fila se convierte en una tarjeta de pares etiqueta/valor, leyendo la etiqueta de `data-l` en cada `td`. Alternativa equivalente: usar `DataCard`/`DataCardField` del catálogo si se promueve. El HTML sigue siendo una tabla real (accesible); no se sustituye por `div`.

## 6. Cifras que no se parten

Saldo, importes y créditos: `white-space:nowrap` y `font-variant-numeric:tabular-nums`. Si el espacio no alcanza, la cifra reduce su tamaño (ver `rc-big` en el `@media`) antes de partirse. «0,00 €» usa espacio duro (`U+00A0`) entre cifra y símbolo.

## 7. Cristal y superficies

- **Cristal** (`--pill-bg`, `--glass-border`, `--blur-*`) solo en: cabecera, pie, menús y superposiciones, la tarjeta de saldo del panel (`rc-hero`) y el bloque de la portada (`rc-land`).
- **Superficie opaca** (`--surface-raised`) en tarjetas con formularios, tablas, datos y textos legales. Las tarjetas de acceso (`AuthCard`) siguen opacas (UI-DEC-002).
- Nunca cristal dentro de cristal ni bajo tablas o datos.

## 8. Estados

Toda pantalla con datos define: carga, vacío, error, sin permiso y éxito (UXEF INT-004). Las maquetas muestran vacío y error donde hay captura; el resto lo define cada especificación y, si no, se hereda de esta regla:

- **Vacío:** `EmptyState` con título en una línea, explicación corta y, si procede, una acción.
- **Error de campo:** texto bajo el campo + borde `--status-danger` + resumen arriba (`ErrorSummary`) cuando hay más de uno.
- **Éxito:** `Banner` con tono éxito.
- **Aviso:** `Banner` por defecto (tono aviso); **error**: `Banner` con `rc-er`.

## 9. Desviaciones respecto al contrato actual — APROBADAS por el dueño

El dueño aprobó D1–D5 (ver `decisiones.md`). **Se implementan en esta entrega** y el agente actualiza `docs/ui/arquitectura-visual.md` en consecuencia (propuesta redactada en `propuestas-cambio-formal/`).

| #   | Decisión aprobada                                                                         | Motivo                                                                           |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| D1  | Campos cortos junto a otros en la misma fila                                              | El defecto principal que reportó el dueño es el campo ancho para contenido corto |
| D2  | Navegación de administración en barra lateral (sustituye a `PanelNav` solo en `/admin/*`) | Uso repetitivo; las pestañas no caben                                            |
| D3  | Principal de administración a 78 rem                                                      | La barra lateral resta ~14 rem                                                   |
| D4  | Filas plegables en Economía y Protecciones (`<details>`, funcionan sin JavaScript)        | 23 formularios idénticos repetidos                                               |
| D5  | Portada a 62 rem y fichas públicas a 56 rem                                               | Que la portada respire en escritorio                                             |

Tokens `--surface-selected` y `--border-warning` y filas en `design-catalog-ACTIVOS.md`: aprobados (ver `decisiones.md`).

## 10. Lo que el agente NO debe hacer

- No tocar `docs/ui/arquitectura-visual.md`, `design-catalog-ACTIVOS.md` ni `tokens.css` por su cuenta: son contrato y requieren aprobación del propietario. Las propuestas van aparte.
- No inventar textos ni datos. Donde el paquete dice «pendiente», se conserva el contenido actual de la web.
- No importar nada desde `design-catalog/`; se promueve copiando y adaptando (ADR 0009).
- No introducir dependencias nuevas ni librerías de iconos.
