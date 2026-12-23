# Verificación: 502 del proxy

- **Slug**: importacion-502-proxy
- **Tested**: 2026-12-23
- **Assessment**: ./assessment.md
- **Fix**: ./fix.md
- **Result**: partial

## Checks Performed

| Check | Command / Action | Result | Notes |
|-------|------------------|--------|-------|
| Reproducción | requiere el proxy de producción | not-run | el propietario confirmó que las tres líneas lo resuelven |
| Regresión | `pnpm verify:batch`, `pnpm test` (2467 pasan, 2 omitidas), `pnpm test:http` (526), `pnpm lint:tokens`, `pnpm build` | pass | un fallo intermitente previo de `api-ai-chat` (4 casos) no se repitió |
| E2E Chromium | `pnpm test:e2e` y proyectos `legal-critico7`, `admin-cierre` | 515/517 y 7/7 | 2 fallos por `ERR_ABORTED` de `__data.json`; repetidos 8 veces cada uno, pasan |

## Residual Risks

- La configuración vive fuera del repositorio.

## Recommendation

Cerrar tras la comprobación del propietario en producción.
