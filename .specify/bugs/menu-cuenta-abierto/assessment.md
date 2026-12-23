# Evaluación: el menú «Cuenta» se queda abierto

- **Slug**: menu-cuenta-abierto
- **Created**: 2026-12-23
- **Source**: texto del propietario y captura `F:\Apps\mardomingo-backoffice\.logs\2.png`
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)
Los desplegables de la cabecera deberían desaparecer al elegir una opción y se quedan fijos.

## Symptom
Tras navegar desde el menú, el desplegable sigue abierto sobre la página. Se esperaba que se cerrara al elegir, al pulsar fuera y con Escape.

## Reproduction
1. Iniciar sesión, abrir «Cuenta».
2. Elegir «Administración».
3. El menú sigue abierto.

## Suspected Code Paths
- `src/lib/components/layout/AccountMenu.svelte` — `<details>` sin ningún control de cierre.

## Root Cause Hypothesis
La cabecera persiste entre navegaciones de cliente de SvelteKit, así que el `<details>` conserva `open`; un `<details>` nativo tampoco se cierra al pulsar fuera ni con Escape. Confianza alta.

## Proposed Remediation
**Preferred**: cerrar el `<details>` al pulsar un enlace, al pulsar fuera y con Escape (devolviendo el foco al `<summary>`). Sin JavaScript sigue siendo un `<details>`.

**Files likely to change**: `AccountMenu.svelte`, `AccountMenu.component.test.ts`, un E2E.

**Tests to add or update**: componente (los tres cierres) y E2E con sesión (navegación de cliente y sin JavaScript).

## Risks & Considerations
- No robar el foco cuando el menú está cerrado.

## Open Questions
Ninguna.
