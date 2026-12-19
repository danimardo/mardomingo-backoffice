# Auditoría de formularios contra UXEF (FORMS, INTERACTION, ACCESSIBILITY)

Fecha: 2026-12-19. Solo lectura: se inspeccionó el código, **sin ejecutar la aplicación ni pruebas**. Muestra: registro
(`RegisterForm`), `TextField`, ajuste de saldo de administración, y perfil del panel (datos fiscales). Quedan **fuera**:
los otros 20 formularios (login, recuperar, compra, consumo, facturas, resto de administración). Estados: PASS, FAIL,
NOT_TESTED, DEVIATION. Veredicto del alcance: **REVIEW_REQUIRED** (sin MUST confirmado como fallo bloqueante; hay uno por
confirmar en ejecución).

## Hallazgos

| ID    | Regla                 | Dónde                                       | Estado            | Hecho observado                                                                                                                                                                                                                                | Sev.  |
| ----- | --------------------- | ------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| F-001 | UX-FORM-005 MUST      | `RegisterForm`, login, recuperar            | FAIL (sin JS)     | `TextField` del registro no recibe `value`: sin JavaScript, un error de validación **vacía el email y las casillas**. Con `use:enhance` el valor se conserva (a confirmar en ejecución). El ajuste de saldo y el perfil sí devuelven `values`. | Alta  |
| F-002 | UX-FORM-006 SHOULD    | `TextField`                                 | FAIL              | Si hay error, la ayuda se **sustituye** por el error (`error ? … : hint`): tras un fallo desaparece la regla de la contraseña (mín./máx.). Además `aria-describedby` apunta solo a uno.                                                        | Media |
| F-003 | UX-FORM-008 SHOULD    | `TextField`, ajuste de saldo, código postal | FAIL              | El componente no admite `inputmode`: créditos y código postal abren el teclado de texto en móvil.                                                                                                                                              | Media |
| F-004 | UX-FORM-001 MUST      | Ajuste de saldo (`cantidad`)                | NOT_TESTED        | La etiqueta es «Créditos» (la unidad está en la etiqueta); sin ayuda con formato ni límite. Revisar con el formulario renderizado.                                                                                                             | Baja  |
| F-005 | UX-FORM-004 SHOULD    | Perfil (código postal, país)                | FAIL              | Todos los campos ocupan el ancho completo, también códigos cortos (código postal, país).                                                                                                                                                       | Baja  |
| F-006 | UX-VIS-001 MUST       | Perfil, tipo fiscal                         | FAIL              | Usa un `<select>` nativo propio (`id="fiscal-tipo"`), no el componente `Select` del sistema de diseño. Comprobar su estilo y si el catálogo cubre el caso.                                                                                     | Media |
| F-007 | WCAG 1.3.5 / FORM-008 | Perfil, datos fiscales                      | NOT_TESTED        | No se ve `autocomplete` en nombre, dirección, código postal ni ciudad (el email y la contraseña sí lo llevan). Confirmar en el DOM.                                                                                                            | Media |
| F-008 | UX-INT-002 MUST       | Todos                                       | FAIL              | No hay aviso de cambios sin guardar (`beforeNavigate` / `beforeunload`: 0 usos). Riesgo real en perfil y administración; menor en formularios cortos.                                                                                          | Media |
| F-009 | UX-FORM-003 MUST      | Registro                                    | PASS              | Casillas legales en `fieldset` con `legend`.                                                                                                                                                                                                   | —     |
| F-010 | UX-FORM-005 MUST      | Registro                                    | PASS (código)     | `ErrorSummary` + error junto a cada campo, con texto e icono (no solo color). Foco tras error: NOT_TESTED.                                                                                                                                     | —     |
| F-011 | UX-INT-003 MUST       | Ajuste de saldo                             | PASS (código)     | Vista previa antes de aplicar y clave de idempotencia. Confirmación textual y deshacer: NOT_TESTED.                                                                                                                                            | —     |
| F-012 | UX-A11Y-004 MUST      | Controles                                   | PASS (por diseño) | Objetivo táctil de 44 px según `Historias.md`; no medido ahora.                                                                                                                                                                                | —     |

## No evaluado

Foco tras error, teclado, lector de pantalla, reflow a 320 px, zoom, axe y los 20 formularios restantes. Ya hay pruebas E2E
de accesibilidad y matriz UX que cubren parte de ello (`e2e/ux-matrix*.spec.ts`, `e2e/panel-a11y.spec.ts`); no se
volvieron a ejecutar.

## Lotes reversibles propuestos

1. **Lote A, componentes (F-002, F-003):** `TextField` admite `inputmode` y mantiene la ayuda junto al error
   (`aria-describedby` con ambos). Cambio central, con tests de componente.
2. **Lote B, conservar lo escrito (F-001):** el registro y los formularios de cuenta devuelven y repintan los valores no
   secretos tras un fallo, también sin JavaScript. Toca `+page.server.ts`: es lógica de formulario, no de negocio.
3. **Lote C, perfil (F-005, F-006, F-007):** `Select` del sistema, anchos proporcionales y `autocomplete` en datos fiscales.
4. **Lote D, cambios sin guardar (F-008):** decidir primero dónde (perfil y administración); no en login ni registro.
5. **Lote E, comprobación:** ejecutar E2E y axe de las páginas tocadas, con capturas.
