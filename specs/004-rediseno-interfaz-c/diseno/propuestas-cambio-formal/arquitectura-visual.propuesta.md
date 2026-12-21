# Propuesta de cambios a `arquitectura-visual.md`

**Estado: PENDIENTE DE APROBACIÓN del propietario.** Según §7 del contrato, cambiar una región, su contenido admitido o la navegación exige su aprobación.

## P1 — Navegación de administración (§2, UI-REG-004, y §6 «Inferido»)

**Actual (§6):** «Inferido: que el administrador navega siempre por `PanelNav` (no hay `Sidebar`, ver `tasks.md`).»

**Propuesto:** UI-REG-004 en `/admin/*` es una barra lateral (`AdminSidebar`) con tres grupos —Operación (Resumen, Usuarios, Facturación, Estadísticas), Plataforma (Apps, Anuncios, Legal), Control (Economía, Protecciones, Auditoría)—. En móvil pasa a barra inferior desplazable. En `/panel/*` sigue `PanelNav`.

**Motivo:** el uso de administración es repetitivo (§1); diez pestañas ocupan dos filas en escritorio (captura `admin__escritorio.png`) y en móvil quedan ocultas.

**Si se rechaza:** se conserva `PanelNav` en administración; el resto del rediseño no depende de esto.

## P2 — Anchos del principal (§2, «Anchura del principal»)

**Actual:** `min(100%, 60rem)`.

**Propuesto:** igual en panel y cuenta. Administración con barra lateral: `min(100%, 78rem)` (barra de 14,5 rem + contenido de ~60 rem). Portada: `min(100%, 62rem)`. Fichas públicas y precios: `min(100%, 56rem)`.

**Motivo:** que la barra lateral no estreche el contenido; que la portada respire.

**Si se rechaza:** 60 rem en todo; el contenido de administración queda de unos 45 rem.

## P3 — Regla de composición 1, formularios (§4)

**Actual:** «Formularios en una sola columna, agrupados por propósito…»

**Propuesto:** añadir: «Los campos cuyo contenido es corto (fecha, importe, cantidad, código postal, país, versión) pueden compartir fila con otros, con el ancho que indica la tabla de anchos de campo (`especificaciones/00-principios.md` §3). El resto sigue en una columna. Los campos nunca se estiran más de lo que su contenido necesita.»

**Motivo:** es el defecto principal que motiva el rediseño (campos demasiado anchos). Es una desviación explícita de UXEF FORMS «una columna por defecto», justificada con evidencia en capturas de Perfil y Anuncios.

**Si se rechaza:** una columna, con ancho máximo por campo, dejando espacio vacío a la derecha.

## P4 — Regla de composición, tablas en móvil (§4, nueva regla 6)

**Propuesto:** «En móvil, las tablas de datos se presentan como filas-tarjeta con etiqueta y valor; el marcado sigue siendo una tabla.»

## P5 — Regla de composición, filas plegables (§4, nueva regla 7)

**Propuesto:** «Los conjuntos de parámetros repetidos con el mismo formulario (Economía, Protecciones) se presentan como filas plegables con `<details>`, de modo que funcionan sin JavaScript. Cada fila conserva su formulario independiente.»

## P6 — Cristal (§4, regla 2)

Sin cambios de fondo. Se confirma el uso en: cabecera, pie, menús, `BalanceHero` (tarjeta de saldo) y `LandingHero` (portada). La barra lateral de administración y las tablas son **opacas**.

## P7 — Tarjeta de saldo en el resumen (§3, «Panel»)

**Propuesto:** documentar que el Resumen del panel tiene un único bloque principal (`BalanceHero`) y una columna lateral de avisos y documentos pendientes en escritorio.
