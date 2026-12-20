# Deuda visual detectada

Mejoras o incoherencias vistas durante el trabajo (UX.md §33.8). No obligan a auditar. Cada línea lleva fecha, qué se
vio y dónde. Nada de esto está aprobado.

- 2026-12-19: auditoría de formularios (`auditoria-formularios-2026-12-19.md`): resueltos F-001 a F-008 y, en la segunda tanda,
  F-004 y F-013 a F-018 (filtros del panel, `BillingFields`, auditoría, anuncios, economía y ajuste). Pendiente la comprobación
  en navegador real del aviso de cambios sin guardar (solo hay prueba de componente) y de las páginas tocadas a 320 px.
- 2026-12-19 (F-019, cerrado): `/admin/anuncios` ya valida el formato `AAAA-MM-DDTHH:MM` con `parseUtcMinute` y el error va al
  campo que falla. Ver la auditoría.
- 2026-12-19 (F-020, cerrado): existe `components/ui/Textarea.svelte` y sustituye los tres `<textarea>` crudos. Ver la auditoría.
- 2026-12-19 (F-021): la paginación de `/admin/auditoria` usa `<button form="paginacion">` crudos para conservar los filtros GET;
  `Pagination` no los cubre. Decisión: ampliar `Pagination` con un modo de formulario o dejar el patrón documentado.
- 2026-12-19: `/favicon.ico` responde 404 en desarrollo (preexistente).
