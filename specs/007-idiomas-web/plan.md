# Plan de implementación: Web en varios idiomas

**Rama**: `007-idiomas-web` | **Fecha**: 2026-12-24 | **Spec**: [spec.md](./spec.md) | **Requisitos**: BE-FR-117 a 126

## Resumen

La web no administrativa, los correos a usuarios y los errores de la API pasan a siete idiomas. Se añaden direcciones por
idioma en las páginas públicas, idioma guardado en la cuenta, contenido y legales traducibles y una equivalencia orientativa
de moneda. Se entrega en **diez lotes integrables**; hasta que el lote 7 activa el inglés, producción se ve igual que hoy.

## Contexto técnico

**Lenguaje**: TypeScript, SvelteKit 2 + Svelte 5, Node 24.21.0.
**Dependencias**: las actuales (Paraglide 2.27.0, `plugin-message-format` 4.5.0). Ninguna dependencia de npm nueva; se añaden
ficheros `woff2` de Poppins (subconjunto devanagari, licencia OFL ya presente) a `static/fonts/poppins/`.
**Almacenamiento**: SQLite con Drizzle; cuatro migraciones aditivas ([data-model.md](./data-model.md)).
**Pruebas**: Vitest (unit, component, integration, http) y Playwright contra el build (`Historias.md` 15).
**Plataforma**: servidor único en la UE (Docker/Coolify).
**Rendimiento**: resolver el idioma no añade consultas (la cuenta ya llega con la sesión). Paraglide incluye en el cliente
todos los idiomas activos de cada mensaje usado: se mide el JS antes y después en los lotes 7 a 9.
**Restricciones**: sin JavaScript todo funciona; 320 px; CSP sin orígenes nuevos; las apps cliente no cambian.
**Escala**: unas 670 claves no administrativas de 1.279 en `messages/es.json`; 6 idiomas que traducir.

## Constitution Check (constitución 3.5.0)

| Principio                   | Cumplimiento                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| I. Dinero                   | No cambia ningún cobro. La equivalencia usa enteros (ppm, `BigInt`), tabla propia y nunca alimenta la tarificación.              |
| II. Privacidad              | Dos cookies técnicas (idioma, moneda). La consulta al BCE no envía datos de personas. Sin terceros en el navegador.              |
| III. Seguridad              | `redirectTo` interno validado; idioma y moneda son listas cerradas validadas con Zod; traducciones tratadas como texto escapado. |
| IV. Modular                 | Sin funcionalidad nueva ni aristas nuevas. Ver Architecture Check.                                                               |
| V. Test-first               | Dominio y `shared/` al 100 %; cada `CA` con test; las pruebas fijan `es-ES` de forma explícita.                                  |
| VI. API                     | Sin cambios de contrato; solo el idioma de `error.message` (se documenta `Accept-Language` en OpenAPI).                          |
| VII. Multi-app              | El contenido traducible es por app; sin casos especiales por app.                                                                |
| VIII. Configurable          | Contenido y legales se editan en el panel. Activar un idioma es un despliegue (textos compilados).                               |
| IX. Accesibilidad e idiomas | `lang` por página y fragmento, selector sin JavaScript, AA y 320 px en los siete idiomas.                                        |
| X. Simplicidad              | Un proceso; la tarea de tipos usa el planificador existente; sin caché nueva.                                                    |
| XI. Logs                    | Eventos nuevos sin datos personales.                                                                                             |
| XII. Validación             | `Accept-Language`, cookies, respuesta del BCE y columnas `translations` validadas en su frontera.                                |
| XIII. Diseño                | Selector con componentes `ui/`/`layout/` y tokens; la fuente devanagari entra por el sistema de diseño.                          |

Sin violaciones: no hay «Complexity Tracking». Re-evaluado tras el diseño: igual.

## Architecture Check

- [x] Constitution Check sin violaciones.
- [x] Ficheros nuevos en su sitio: `$lib/shared/locale.ts`, `$lib/format/`, `params/publicLocale.ts`, rutas bajo
      `(public)/[[lang=publicLocale]]/`, `scripts/verify-messages.mjs`, `docs/i18n/glosario.md`.
- [x] Aristas nuevas entre funcionalidades: **ninguna**. El idioma llega por parámetro a `notifications`, `legal`, `credits`
      y `ai` desde quien ya resuelve el destinatario. `pricing` expone las equivalencias; las rutas las componen.
- [x] Tablas nuevas con dueña: `legal_translations` (`legal`), `currency_rates` (`pricing`). Columnas: `user.*` (`accounts`),
      `terms_acceptances.locale` (`legal`), `translations` en `apps`, `app_operations`, `announcements` (`apps`, donde está su
      esquema) y `packs` (`payments`).
- [x] Sin transacciones nuevas con `await`; la escritura de tipos es una transacción síncrona.
- [x] Reutiliza `/preferencias`, el patrón de cookie del tema, el adaptador `ecb`, `jobs/`, `parseForm` y la auditoría.
- [x] Abstracciones nuevas justificadas: `resolveLocale` (una sola precedencia para web, API y correos) y `localizedText`
      (una sola regla de reserva). Sin dependencias nuevas. ADR 0016.
- [x] Eventos en `events.ts` de `accounts` (idioma fijado), `legal` (traducción publicada) y `pricing` (tipos actualizados o
      fallidos).
- [x] Tests: ver [quickstart.md](./quickstart.md) y la columna de lotes de `tasks.md`.
- [x] Interfaz: enlaces con `resolve()`; el selector y la moneda son formularios POST; nada depende de JavaScript.
- [x] Seguridad: publicar traducciones exige administrador en el servidor; la API no cambia de autorización.
- [x] Impacto: OpenAPI (cabecera documentada), `sitemap.xml`, `robots`, exportación RGPD, tests HTTP y E2E existentes.
- [x] No rompe reglas; el orden de `handle` está enmendado en la constitución 3.5.0.

## Estructura

```text
src/
  params/publicLocale.ts
  lib/shared/locale.ts              Locale, resolveLocale, formatTagOf, localizedText
  lib/format/                       reciben la etiqueta de formato
  lib/server/web/locale.ts          paso de handle: lee cabeceras/cookies/sesión, redirige y fija locals
  lib/components/layout/LanguageMenu.svelte, CurrencyForm.svelte
  routes/(web)/(public)/[[lang=publicLocale]]/{+page, precios, apps/[slug], terminos, privacidad, cookies, uso-aceptable}
messages/{es,en,fr,de,it,pt,hi}.json
project.inlang/settings.json        `locales` = idiomas activos (única fuente de la activación)
scripts/verify-messages.mjs
docs/i18n/{glosario.md,contenido-en.md}
```

## Lotes

Cada lote se integra en `main` por separado, con `verify:batch` en verde, y no rompe producción.

| Lote | Contenido                                                                         | Migración                                        | Qué ve el usuario                                                    |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| 1    | Base: resolución, `handle`, Paraglide, comprobación de textos, pruebas en `es-ES` | —                                                | Nada                                                                 |
| 2    | Sin literales; formatos por idioma; plurales                                      | —                                                | Nada                                                                 |
| 3    | Rutas públicas con `[[lang]]`, `hreflang`, mapa del sitio                         | —                                                | Nada (solo `es`)                                                     |
| 4    | Idioma de la cuenta, correos, invitaciones, perfil, RGPD                          | `user.locale`, `user.currency`                   | Selector de idioma de invitación y perfil ocultos con un solo idioma |
| 5    | Contenido administrable por idioma                                                | `translations`                                   | Campos nuevos en administración                                      |
| 6    | Legales en inglés                                                                 | `legal_translations`, `terms_acceptances.locale` | Publicación del inglés en administración                             |
| 7    | Inglés: traducción, selector, activación, errores de la API                       | —                                                | Web en español e inglés                                              |
| 8    | Francés, alemán, italiano y portugués                                             | —                                                | Seis idiomas                                                         |
| 9    | Hindi y fuente devanagari                                                         | —                                                | Siete idiomas                                                        |
| 10   | Equivalencia de moneda (independiente de 5 a 9; requiere 1, 2 y 4)                | `currency_rates`                                 | Cifra orientativa                                                    |

**Activación (propietario, 2026-12-24)**: el inglés queda activo al desplegar el lote 7, sin condicionarlo a la publicación de
la política de cookies ni de los textos legales, y sin interruptor. El propietario publica la política de cookies y, si
quiere, los legales en inglés justo después del despliegue, y revisa las traducciones del contenido ya publicado. El lote 10
amplía la política de cookies con la moneda.

## Riesgos

| Riesgo                                                              | Mitigación                                                                                   |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Playwright usa `en-US` por defecto y la suite actual espera español | Lote 1 fija `locale: 'es-ES'` y `Accept-Language: es` antes de activar nada                  |
| `resolve()` con parámetro opcional y grupo de rutas                 | Tarea de comprobación al empezar el lote 3; si no tipa, se revisa ADR 0016 antes de seguir   |
| Mensaje evaluado a nivel de módulo                                  | Test de arquitectura en el lote 1                                                            |
| Mover las rutas públicas rompe enlaces o cabeceras por ruta         | Las rutas visibles sin prefijo no cambian; tests HTTP de CSP, cookies y robots               |
| Pesa más el JavaScript con siete idiomas                            | Medir en 7, 8 y 9; si molesta, evaluar la compilación por idioma de Paraglide (experimental) |
| Traducciones sin revisión nativa                                    | Glosario; se informa como no verificado                                                      |
