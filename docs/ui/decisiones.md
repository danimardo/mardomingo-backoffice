# Decisiones visuales

Registro breve (`UI-DEC-xxx`, UX.md §33.2). Las decisiones de producto de mayor alcance viven en `docs/adr/`.

## UI-DEC-001: los efectos solo siguen las preferencias del dispositivo

- **Fecha:** 2026-12-19. **Estado:** aprobada por el propietario (DS-11, ADR 0009; T459).
- **Decisión:** no existe ajuste propio para reducir efectos. Mandan `prefers-reduced-motion`,
  `prefers-reduced-transparency`, `prefers-contrast` y `forced-colors`; el ajuste de tema (Sistema / Claro / Oscuro) se
  conserva.
- **Desviación de UXEF y UX.md:** `UX.md` §11.1, §23.1 y LG-05 piden un control propio cuando la detección no sea fiable.
  Se registra como **DEVIATION** aceptada. Alternativa opaca: el cristal cae a superficie opaca con esas preferencias.
- **Alternativa descartada:** restituir un control en `/preferencias`.
- **Revisar si:** la cobertura real de `prefers-reduced-transparency` resulta insuficiente en los navegadores de las
  personas usuarias (el soporte no se ha verificado con la documentación oficial).

## UI-DEC-002: las pantallas de cuenta usan una tarjeta opaca (`AuthCard`)

- **Fecha:** 2026-12-19. **Estado:** implementada; pendiente de verificar en navegador (T461).
- **Decisión:** entrar, registrarse, recuperar, verificar y confirmar email se muestran en una tarjeta opaca, no en
  cristal (formularios sobre superficie opaca, Historias 16.3; UXEF VIS-003).
- **Alternativa descartada:** formulario suelto sobre el fondo.
