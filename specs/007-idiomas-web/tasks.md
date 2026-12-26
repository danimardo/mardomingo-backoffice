# Tareas: Web en varios idiomas (007)

**Entrada**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/locale.md](./contracts/locale.md), [quickstart.md](./quickstart.md).

**Formato**: `[ID] [P?] [US?] descripción con ruta`. `[P]`: puede ir en paralelo. Las pruebas se escriben antes y deben
fallar primero (constitución, principio V). `ID` en las pruebas: el `ID-FR` o `BE-FR` que cubren.

**Cada fase es un lote integrable por separado** y termina con su checkpoint (`Historias.md` 15.29): `pnpm check`,
`lint:changed`, `verify:batch`, `test`, y si toca rutas o interfaz, `build`, `test:http` y `test:e2e`, en serie y anotando
tiempos. Lo no ejecutado se declara «no verificado».

## Fase 1: Lote 1, base de idioma (bloquea todo)

Objetivo: la maquinaria de idioma con solo `es` activo; ningún cambio visible.

- [x] T001 Fijar `use.locale: 'es-ES'` en `playwright.config.ts` y `Accept-Language: es` en los clientes de `tests/http/` y `tests/setup/http.global-setup.ts`; la suite actual pasa igual
- [x] T002 [P] Pruebas de `resolveLocale`, `formatTagOf` y `localizedText` (tablas de [contracts/locale.md](./contracts/locale.md): `q=0`, `*`, cabecera mal formada, `es-AR`, `ca,es,en`, `ja`, idioma guardado no activo; reserva pedido → `en` → `es`) con `fast-check` en `src/lib/shared/locale.test.ts`
- [x] T003 Implementar `Locale`, `resolveLocale({ enabled, surface, pathLocale, cookie, account, acceptLanguage })`, `formatTagOf` y `localizedText` (devuelve `{ text, lang }`) en `src/lib/shared/locale.ts`, cobertura 100 %
- [x] T004 [P] Prueba del paso de idioma (administración `es`; API; web; error antes del paso con idioma explícito) en `src/hooks.server.test.ts`
- [x] T005 Crear `src/lib/server/web/locale.ts`, poner el paso tras `sessionStep` en `src/hooks.server.ts`, tipar `locals.locale` y `locals.formatTag` en `src/app.d.ts` y pasar `{ locale }` explícito en `unexpectedErrorResponse`, `rejectedFormResponse` y `corsStep`
- [x] T006 En `vite.config.ts` usar `strategy: ['custom-request', 'baseLocale']`; registrar `defineCustomServerStrategy` en `src/lib/server/web/locale.ts` y `defineCustomClientStrategy` en `src/hooks.client.ts`; devolver `locale`, `formatTag` y `enabledLocales` en `src/routes/+layout.server.ts` y sincronizar `document.documentElement.lang` con `{#key}` en `src/routes/+layout.svelte` (comprobar antes en Context7 la firma de ambas funciones en la 2.27.0)
- [x] T007 [P] Prueba de `scripts/verify-messages.mjs` (clave que falta, variable distinta, plural sin `other`, clave sobrante, prefijo de administración exento) en `tests/scripts/verify-messages.test.ts`
- [x] T008 Implementar `scripts/verify-messages.mjs` (lee `locales` de `project.inlang/settings.json`; lista explícita de prefijos solo de administración comprobada con `grep` de sus usos) y enlazarlo en `package.json`, `scripts/verify-batch.mjs` y el CI
- [x] T009 [P] Test de arquitectura que falla si hay `m.…()` evaluado a nivel de módulo en `tests/architecture/messages-scope.test.ts`, y corregir los casos que señale
- [x] T010 Checkpoint del lote 1

## Fase 2: Lote 2, textos sin literales y formatos por idioma (depende del lote 1)

Objetivo (US1): nada visible queda fuera de Paraglide ni con formato fijo. Sin cambio visible en español.

- [x] T011 [US1] Inventariar literales visibles fuera de administración en `src/routes/(web)/`, `src/lib/components/`, `src/lib/server/` y `src/lib/schemas/` (incluidos `aria-label`, `alt`, títulos y el «Antes → después» de `src/lib/components/ui/ConfirmationSummary.svelte`) y añadir el resultado como lista en `specs/007-idiomas-web/research.md`
- [x] T012 [US1] Mover esos literales a `messages/es.json` y sustituir los textos concatenados y los plurales a mano por variantes de mensaje (`plural`) en los ficheros inventariados, incluidos `src/lib/server/web/price-examples.ts` y `src/routes/(web)/(public)/precios/+page.svelte`
- [x] T013 [P] [US1] Pruebas de formato con las etiquetas `es-ES`, `en-GB`, `en-US`, `de-DE`, `hi-IN` (ID-FR-006) en `src/lib/format/credits.test.ts`, `src/lib/format/dates.test.ts` y `src/lib/components/payments/format.test.ts`
- [x] T014 [US1] Exigir la etiqueta de formato en `src/lib/format/{credits,dates,labels}.ts` y `src/lib/components/payments/format.ts`; actualizar los llamantes; administración pasa `es-ES`
- [x] T015 [US1] Sustituir `es-ES` fijo en `src/lib/components/ui/BarChart.svelte`, `ChartContainer.svelte`, `precios/+page.svelte`, `panel/bienvenida/+page.svelte` y los ordenamientos por nombre visibles (`localeCompare`) de `src/lib/server/features/apps/presenters.ts` y `src/lib/server/web/{delete-account,used-apps}.ts`
- [x] T016 [US1] Checkpoint del lote 2

## Fase 3: Lote 3, direcciones públicas por idioma (US3, depende del lote 1)

Prueba independiente: las rutas sin prefijo responden como hoy; con un segundo idioma activado en la prueba, existen sus variantes.

- [x] T017 [US3] Comprobar que `resolve('/[[lang=publicLocale]]/precios', { lang })` tipa y enruta en la versión instalada (ruta de ensayo, luego se borra); si falla, parar y revisar `docs/adr/0016-idiomas-rutas-y-resolucion-propia.md`
- [x] T018 [P] [US3] Pruebas unitarias del matcher, de la redirección (sin preferencia no redirige; `fr` a `/fr/precios`; prefijo manda; `Vary`) y de `hreflang`/`sitemap` con idiomas inyectados en `src/params/publicLocale.test.ts` y `src/lib/server/web/seo.test.ts`
- [x] T019 [US3] Crear `src/params/publicLocale.ts` (idiomas activos salvo `es`)
- [x] T020 [US3] Mover `+page`, `precios`, `apps/[slug=appSlug]`, `terminos`, `privacidad`, `cookies` y `uso-aceptable` a `src/routes/(web)/(public)/[[lang=publicLocale]]/` y actualizar todos los `resolve()` que apunten a ellas
- [x] T021 [US3] Redirección 303 con `Vary: Accept-Language, Cookie` y `Cache-Control: private` en `src/lib/server/web/locale.ts`
- [x] T022 [US3] `alternate`, `x-default` (solo si `en` está activo) y `canonical` en un componente `src/lib/components/layout/AlternateLinks.svelte`; `sitemapXmlOf` con idiomas activos en `src/lib/server/web/seo.ts` y `src/routes/sitemap.xml/+server.ts`
- [x] T023 [US3] Prueba HTTP: rutas sin prefijo iguales (CSP, cookies, robots), `/en/precios` 404 con solo `es`, `/ja/precios` 404, rutas de acceso intactas (ID-FR-013) en `tests/http/idiomas-rutas.test.ts`
- [x] T024 [US3] Checkpoint del lote 3

## Fase 4: Lote 4, idioma de la cuenta, correos e invitaciones (US2, depende del lote 1)

- [x] T025 [P] [US2] Pruebas de integración: registro guarda el idioma; inicio de sesión web, API y por navegador lo fija solo si es `null`; la elección del perfil no se sobrescribe; cuenta anterior recibe en español (BE-FR-119) en `src/lib/server/features/accounts/locale.int.test.ts`
- [x] T026 [P] [US2] Pruebas de cada plantilla con `locale` (asunto, texto, HTML con `lang`, fechas y plurales) en `src/lib/server/features/notifications/emails/emails.test.ts`
- [x] T027 [US2] Añadir `user.locale` (texto, nulo) y `user.currency` (texto, nulo) en `src/lib/server/features/accounts/schema.ts`, generar la migración y anotarla en `docs/operaciones/migraciones.md`
- [x] T028 [US2] `accounts`: fijar y cambiar el idioma (registro, inicios de sesión, perfil), exponerlo en `sessionUserOf` y junto al email en `user-email.ts` y `verifiedUserEmails`; evento sin datos personales en `events.ts`
- [x] T029 [US2] Hacer obligatorio `locale` en `AccountEmail` (`src/lib/server/features/notifications/service.ts`) y propagarlo a todas las plantillas de `emails/` (incluido `layout.ts`); `admin-alert.ts` queda en `es`
- [x] T030 [US2] Pasar el idioma en todos los llamantes: `accounts/{index,service,email-change,password-change,invitations}.ts`, `ai/service.ts`, `privacy/service.ts`, `jobs/index.ts`, `web/legal-publish.ts`
- [x] T031 [P] [US2] Prueba de invitación en un idioma activo inyectado: correo, reenvío y cuenta creada (BE-FR-121) en `src/lib/server/features/accounts/invitations-manage.int.test.ts` y `invitations-accept.int.test.ts`
- [x] T032 [US2] Selector de idioma (solo activos, `es` propuesto; oculto si solo hay uno) en `src/routes/(web)/admin/usuarios/invitar/`, `src/lib/server/web/invitation-form.ts` y `src/lib/schemas/accounts/invitation.ts`; `invitations.locale` pasa a `user.locale` al aceptar
- [x] T033 [US2] Campo de idioma en `src/routes/(web)/panel/perfil/` (oculto si solo hay uno), con cookie `mm_locale`
- [x] T034 [US2] Incluir `locale` y `currency` en la exportación y ponerlos a `null` al borrar la cuenta (`accounts/erasure.ts`, `privacy/service.ts`), con sus pruebas (ID-FR-016)
- [x] T035 [US2] Checkpoint del lote 4

## Fase 5: Lote 5, contenido administrable por idioma (US5, depende del lote 1)

`translations`: `{ "<idioma≠es>": { campo: texto } }`, `z.strictObject` por tabla, sin textos vacíos, mismo límite de
longitud que el español; columna corrupta: se registra y se usa el español.

- [x] T036 [P] [US5] Pruebas de guardar, auditar y resolver la reserva en `src/lib/server/features/apps/translations.int.test.ts` y `src/lib/server/features/payments/translations.int.test.ts`
- [x] T037 [US5] Añadir `translations text NOT NULL DEFAULT '{}'` (con `jsonCheck`) a `apps`, `app_operations`, `announcements` (`features/apps/schema.ts`) y `packs` (`features/payments/schema.ts`); migración y nota en `docs/operaciones/migraciones.md`
- [x] T038 [US5] Esquemas, escritura con auditoría y lectura resuelta por idioma en `features/apps/{repository,admin-apps,announcements-admin,operation-settings,presenters,landings,panel-apps,panel-announcements}.ts` y `features/payments/{repository,admin-packs}.ts`
- [x] T039 [US5] Campos «Otros idiomas» (uno por idioma del conjunto de siete, plegados, con `lang`) en `admin/apps/[slug]/`, `.../operaciones/[key]/`, `admin/anuncios/` y los paquetes de `admin/economia/`, con sus schemas y form actions
- [x] T040 [US5] Pasar el idioma en los `load` públicos y del panel y en el mensaje de mantenimiento; marcar `lang` cuando se use la reserva (ID-FR-005). La API fuera de errores sigue en español y el fichero de apps (spec 005) no cambia: prueba que lo fije en `features/apps/export-app.int.test.ts`
- [x] T041 [US5] Checkpoint del lote 5

## Fase 6: Lote 6, legales en inglés (US5, depende del lote 1)

- [x] T042 [P] [US5] Pruebas: publicar el inglés no pide reaceptar; se muestra el inglés con aviso y enlace; sin inglés, español con aviso; la aceptación guarda `locale` (BE-FR-124) en `src/lib/server/features/legal/translations.int.test.ts`
- [x] T043 [US5] Tabla `legal_translations` (solo inserción, triggers) y `terms_acceptances.locale` nulo en `features/legal/schema.ts`; migración y nota
- [x] T044 [US5] Publicar y leer traducciones en `features/legal/{publish,repository,service}.ts`; registrar `locale` en `accept-documents.ts`, registro, invitación, panel y compra; incluirlo en `export.ts`
- [x] T045 [US5] Publicación del inglés (por versión, con motivo y auditoría) en `src/routes/(web)/admin/legal/` y aviso de prevalencia en `src/lib/components/legal/LegalDocument.svelte` y `src/lib/server/web/legal-page.ts`
- [x] T046 [P] [US5] Redactar como **borrador** el inglés de los documentos vigentes y el cambio de la política de cookies (`mm_locale`) en `docs/legal/`; los publica el propietario
- [x] T047 [US5] Checkpoint del lote 6

## Fase 7: Lote 7, inglés activo (US1, US2, US3; depende de los lotes 2 a 6)

Es el MVP visible. Prueba independiente: registro, verificación y compra sin ver español (SC-002).

- [x] T048 [US1] Crear `docs/i18n/glosario.md` (saldo, créditos, paquete, reserva, deuda, invitación, saldo de regalo, tratamiento) con las siete columnas (ID-FR-009)
- [x] T049 [US1] Traducir las claves no administrativas a `messages/en.json` según el glosario
- [x] T050 [P] [US1] Prueba del selector (sin JavaScript, cookie, cuenta, `redirectTo` interno, prefijo en páginas públicas, aviso de formularios) en `tests/http/idiomas-selector.test.ts` y componente en `src/lib/components/layout/LanguageMenu.component.test.ts`
- [x] T051 [US1] `LanguageMenu.svelte` (nombres en su lengua con `lang`, ≤ 2 acciones, aviso visible) en `SiteHeader`/`SiteFooter` y marcos del panel, fuera de administración; acción `idioma` en `src/routes/(web)/(public)/preferencias/+page.server.ts`
- [x] T052 [P] [US1] Pruebas de `error.message` por `Accept-Language`, cuenta, idioma no admitido y sin indicación (BE-FR-120) en `tests/http/api-idioma.test.ts`
- [x] T053 [US1] Idioma explícito en `src/lib/server/api/{errors,handler}.ts`; `Accept-Language` documentado en `api/openapi.ts`, `docs/api/openapi-v1.json` y `docs/api/api-v1.md`; ejemplos siguen en `es`
- [x] T054 [US1] Activar `en` en `project.inlang/settings.json`; medir el JavaScript del cliente antes y después y anotarlo en `research.md`
- [x] T055 [US1] Preparar el inglés del contenido publicado en `docs/i18n/contenido-en.md` para introducirlo en administración (tarea del propietario o autorizada por él)
- [x] T056 [US1] E2E `e2e/idiomas.spec.ts`: escenarios de US1 a US3 en `en-US`, `ja-JP` y `ca,es,en`, correos del outbox, `/en/…`, sin JavaScript, 320 px y axe
- [x] T057 [US1] Checkpoint del lote 7. El inglés queda activo al desplegar (propietario, 2026-12-24); la política de cookies y los legales en inglés los publica el propietario justo después

## Fase 8: Lote 8, francés, alemán, italiano y portugués (US1, depende del lote 7)

- [x] T058 [P] [US1] `messages/fr.json` según el glosario
- [x] T059 [P] [US1] `messages/de.json`
- [x] T060 [P] [US1] `messages/it.json`
- [x] T061 [P] [US1] `messages/pt.json` (neutro con base europea)
- [x] T062 [US1] Activar los cuatro en `project.inlang/settings.json` y ampliar `e2e/idiomas.spec.ts` (todas las pantallas a 320 px sin desbordes, SC-004); corregir en `components/ui/` o `layout/`, nunca con estilos locales
- [x] T063 [US1] Checkpoint del lote 8 (medida de JavaScript; calidad de traducción: no verificada por nativos)

## Fase 9: Lote 9, hindi (US1, depende del lote 8)

- [x] T064 [P] [US1] Añadir los `woff2` devanagari de Poppins (400 a 700, OFL) a `static/fonts/poppins/`, con `@font-face` y `unicode-range` en una familia aplicada solo con `:lang(hi)` por el sistema de diseño (`src/app.css`, `src/lib/design-system/`); «हिन्दी» en el selector usa fuente del sistema
- [x] T065 [US1] `messages/hi.json` y activar `hi`
- [x] T066 [US1] E2E: en español no se pide ningún fichero devanagari; en hindi, 320 px sin solapes y cifras con agrupación `hi-IN`, en `e2e/idiomas.spec.ts`
- [x] T067 [US1] Checkpoint del lote 9

## Fase 10: Lote 10, equivalencia de moneda (US4; depende de los lotes 1, 2 y 4; independiente de 5 a 9)

`currency_rates`: `currency` PK, `rate_ppm` entero seguro > 0, `ecb_date`, `fetched_at`. No se muestra con
`hoy − ecb_date > 7 días`. `user.currency`: `null` según navegador, `'none'` sin equivalencia, o ISO 4217.

- [x] T068 [P] [US4] Pruebas del dominio (región → moneda, región euro o desconocida, 7 días, `BigInt`, decimales por moneda) en `src/lib/server/features/pricing/domain/equivalence.test.ts`
- [x] T069 [US4] Implementar `features/pricing/domain/equivalence.ts`
- [x] T070 [P] [US4] Pruebas del adaptador (CSV de todas las monedas grabado, fila inválida, sin cuerpo, 5xx) en `src/lib/server/adapters/ecb/ecb-reference-rates.test.ts`, comprobando antes la clave de serie en la documentación del BCE
- [x] T071 [US4] Puerto, implementación y falso en `src/lib/server/adapters/ecb/`; tabla y migración en `features/pricing/`; tarea diaria en `src/lib/server/jobs/` y simulador en `tests/mock-servers/`; eventos en `pricing/events.ts`
- [x] T072 [US4] Cookie `mm_currency`, acción `moneda` en `preferencias/+page.server.ts`, `user.currency` y componente `src/lib/components/layout/CurrencyForm.svelte` (nombres con `Intl.DisplayNames`), con pruebas
- [x] T073 [US4] Mostrar la cifra orientativa (aproximación, nota y fecha) en precios, fichas de apps con precio, compra (con «se cargan euros; la conversión final la hace tu banco») y saldo en euros del panel; nunca en correos, movimientos, facturas ni administración (BE-FR-122); textos en todos los idiomas activos
- [x] T074 [P] [US4] Borrador de la ampliación de la política de cookies (`mm_currency`) en `docs/legal/`; la publica el propietario antes de integrar
- [x] T075 [US4] E2E de US4 con regiones US, IN, GB, sin región y tipos de 8 días en `e2e/moneda.spec.ts`
- [x] T076 [US4] Checkpoint del lote 10

## Fase final: cierre

- [ ] T077 [P] Actualizar `docs/operaciones/` (activación de idiomas, tipos del BCE, orden de despliegue) y `CLAUDE.md` si cambian los comandos
- [ ] T078 `pnpm test:trace`, `pnpm validate` completo, matriz de navegadores y capturas de regresión en el contenedor de Playwright; informar cada comprobación de UX como comprobada, pendiente, no verificable o no aplica

## Dependencias

```text
1 ─┬─ 2 ─┐
   ├─ 3 ─┤
   ├─ 4 ─┼─ 7 ── 8 ── 9
   ├─ 5 ─┤
   └─ 6 ─┘
1, 2, 4 ── 10
```

- Los lotes 2 a 6 pueden hacerse en paralelo, salvo dos choques: las migraciones (generar solo con `main` actualizado) y
  `messages/es.json` (ficheros de contención, `ARCHITECTURE.md` 10).
- El lote 7 exige 2 a 6. Si el lote 10 va después del 7, sus textos se escriben en todos los idiomas activos.

## Paralelismo

Dentro de un lote, las tareas `[P]` (pruebas y ficheros separados). En los lotes 8 y 10: T058 a T061; T068 y T070.

## Estrategia

MVP visible: lotes 1 a 7 (español e inglés). Los lotes 1 a 6 se pueden desplegar según se cierran sin que cambie lo que ve
nadie. Después, 8, 9 y 10 en cualquier momento, cada uno con valor propio.
