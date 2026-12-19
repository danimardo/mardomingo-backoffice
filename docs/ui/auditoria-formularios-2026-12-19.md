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

## Ampliación (2026-12-19, segunda tanda): resto de formularios

Inspección del código de los 31 ficheros con `<form>` y corrección de lo seguro y local. Los estados son de código, salvo lo
que se indica como ejecutado.

| ID    | Regla                 | Dónde                                                                                                           | Estado        | Qué se hizo / observado                                                                                                                                                                          |
| ----- | --------------------- | --------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-004 | UX-FORM-001/006/008   | Ajuste de saldo (`cantidad`)                                                                                    | RESUELTO      | Ayuda «Número entero de créditos, entre 1 y 100.000», `inputmode="numeric"` (antes `decimal`, que no cuadraba con «entero») y anchura media.                                                     |
| F-013 | UX-VIS-001 MUST       | Filtros de consumo, movimientos y facturas; ficha de usuario                                                    | RESUELTO      | `<select>` nativos con estilos propios sustituidos por `Select` del sistema (ids y nombres iguales; el valor sale del filtro aplicado).                                                          |
| F-014 | UX-FORM-004/008       | Filtros de fechas (consumo, movimientos)                                                                        | RESUELTO      | `inputmode="numeric"`, `autocomplete="off"` y anchura corta. El formato (`dd/mm/aaaa`) ya está en la etiqueta.                                                                                   |
| F-015 | UX-VIS-001 MUST       | `BillingFields` (compra), tipo de cliente                                                                       | RESUELTO      | `Select` del sistema; la ayuda pasa al propio `Select` (no se pierde el `aria-describedby`). Anchuras proporcionales en NIF, código postal, ciudad y país.                                       |
| F-016 | UX-VIS-001 / FORM-003 | `/admin/auditoria`, filtros                                                                                     | RESUELTO      | Entradas crudas sustituidas por `TextField` (`TextField` admite ahora `type="date"`, con prueba), agrupadas en `fieldset` con leyenda propia.                                                    |
| F-017 | UX-FORM-005 MUST      | `/admin/anuncios`, crear y guardar                                                                              | RESUELTO      | Tras un fallo (fecha inválida) se perdía lo escrito sin JavaScript. La acción devuelve los valores con prefijo `crear.`/`guardar.` y el formulario los repinta; prueba E2E nueva.                |
| F-018 | UX-FORM-004/008       | Anuncios (fechas y versiones), economía (tipo de cambio y precio manual)                                        | RESUELTO      | Anchuras proporcionales y `autocomplete="off"`; teclado numérico en el tipo de cambio y el precio manual.                                                                                        |
| F-019 | UX-FORM-005 MUST      | Anuncios: la fecha acepta texto libre                                                                           | DEUDA         | `Date.parse("esto no es una fecha:00Z")` es una fecha válida en V8 y el anuncio se guarda. Validar el formato `AAAA-MM-DDTHH:MM` con Zod en `instantOf` es lógica de validación: ver `deuda.md`. |
| F-020 | UX-VIS-001            | Textareas de plantilla, predeterminados y legal                                                                 | DEUDA         | Tres `<textarea>` sin componente del sistema de diseño (no existe `Textarea`). Crear el componente es decisión de diseño: ver `deuda.md`.                                                        |
| F-021 | UX-VIS-001            | `/admin/auditoria`, paginación                                                                                  | DEUDA         | Los botones Anterior/Siguiente son `<button>` crudos con `form="paginacion"`; el componente `Pagination` no cubre el caso de un formulario GET con filtros.                                      |
| F-022 | UX-FORM-005 / 008     | Sesiones, cierre de sesión, `logout`, verificar, confirmar email, aviso de documentos pendientes, borrar cuenta | PASS (código) | Formularios de un botón o con campos con `autocomplete` correcto (`current-password`); `PendingAcceptancesBanner` usa casillas con etiqueta. Sin cambios.                                        |

**Verificado (ejecutado)**: `pnpm check` y `pnpm lint:changed` en verde en cada bloque; `test:related` de `TextField` (26) y
`BillingFields`; Chromium: `panel-estados`, `panel-a11y`, `no-js` y `sesion` (67/67), `admin-contenido` y `a11y` (188/188), y
las pruebas de anuncios, economía y ajuste tras los últimos cambios.

**No verificado**: foco tras error en navegador real, lector de pantalla, zoom y reflow a 320 px de las páginas tocadas, Firefox y
WebKit, y las capturas de regresión visual (los filtros y datos de facturación cambian de aspecto: hay que regenerar las
líneas base en el contenedor oficial si la captura incluye esas pantallas).
