# Verificación: filas alineadas

- **Slug**: campos-desalineados
- **Tested**: 2026-12-23
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: verified

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproducción | E2E de alineación a cinco anchos en el panel | pass | falló antes de corregir la especificidad |
| Revisión visual | capturas de panel (390, 768, 1440) y administración (390, 1024, 1440), revisada una muestra | pass | |
| Regresión | `pnpm verify:batch`, `pnpm test` (2467 pasan, 2 omitidas), `pnpm test:http` (526), `pnpm lint:tokens`, `pnpm build` | pass | un fallo intermitente previo de `api-ai-chat` (4 casos) no se repitió |
| E2E Chromium | `pnpm test:e2e` y proyectos `legal-critico7`, `admin-cierre` | 515/517 y 7/7 | 2 fallos por `ERR_ABORTED` de `__data.json`; repetidos 8 veces cada uno, pasan |

## Residual Risks

- Solo Chromium; `subgrid` en Firefox y WebKit sin probar. Las capturas de regresión visual (contenedor) no se han regenerado.

## Recommendation

Cerrar tras la comprobación del propietario en producción.
