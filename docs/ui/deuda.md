# Deuda visual detectada

Mejoras o incoherencias vistas durante el trabajo (UX.md §33.8). No obligan a auditar. Cada línea lleva fecha, qué se
vio y dónde. Nada de esto está aprobado.

- 2026-12-19: auditoría de formularios (`auditoria-formularios-2026-12-19.md`): resueltos F-001 a F-008 y, en la segunda tanda,
  F-004 y F-013 a F-018 (filtros del panel, `BillingFields`, auditoría, anuncios, economía y ajuste). Pendiente la comprobación
  en navegador real del aviso de cambios sin guardar (solo hay prueba de componente) y de las páginas tocadas a 320 px.
- 2026-12-19 (F-019): `/admin/anuncios` acepta fechas con texto libre porque `Date.parse` de V8 es permisivo; la validación del
  formato `AAAA-MM-DDTHH:MM` es lógica de validación (esquema Zod), no de interfaz. Evidencia: con «esto no es una fecha» el anuncio
  se guardó. Propuesta: validar el formato en `instantOf` y cubrirlo con una prueba de unidad.
- 2026-12-19 (F-020): faltan un componente `Textarea` en `components/ui/` y su promoción desde el catálogo. Hoy hay tres
  `<textarea>` crudos (plantilla de operación, datos predeterminados y contenido de documento legal). Decisión de diseño: aprobar
  el componente antes de migrarlos.
- 2026-12-19 (F-021): la paginación de `/admin/auditoria` usa `<button form="paginacion">` crudos para conservar los filtros GET;
  `Pagination` no los cubre. Decisión: ampliar `Pagination` con un modo de formulario o dejar el patrón documentado.
- 2026-12-19: `/favicon.ico` responde 404 en desarrollo (preexistente).
