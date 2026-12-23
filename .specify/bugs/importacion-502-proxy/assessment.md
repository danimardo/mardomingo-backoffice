# Evaluación: 502 en la vista previa de importación

- **Slug**: importacion-502-proxy
- **Created**: 2026-12-23
- **Source**: texto del propietario
- **Verdict**: valid
- **Severity**: high

## Report (verbatim or summarized)
La vista previa de `/admin/apps/importar` daba 502 aunque la aplicación respondía 200. Con los búferes añadidos en Nginx Proxy Manager funciona (confirmado por el propietario el 2026-12-23).

## Symptom
502 del proxy en una respuesta correcta de la aplicación.

## Reproduction
1. Importar un JSON y pulsar «Ver vista previa» detrás de NPM sin configuración avanzada. No reproducido en local (depende del proxy).

## Suspected Code Paths
- Configuración de NPM, fuera del repositorio; `docs/operaciones/puesta-en-produccion.md` no la mencionaba.

## Root Cause Hypothesis
Las cabeceras de la respuesta no caben en el búfer por defecto del proxy. La causa exacta (qué cabecera) es inferencia: confianza media. El arreglo sí está confirmado.

## Proposed Remediation
**Preferred**: documentar las tres directivas en «Advanced» del Proxy Host.

**Files likely to change**: `docs/operaciones/puesta-en-produccion.md`.

**Tests to add or update**: ninguna automática (configuración externa).

## Risks & Considerations
- Hay que repetirlo si se recrea el Proxy Host.

## Open Questions
Ninguna.
