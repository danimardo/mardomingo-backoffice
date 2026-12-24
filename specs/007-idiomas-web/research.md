# Investigación

Consultado en Context7 el 2026-12-24 (`/generaltranslation/paraglide-js`, `/sveltejs/kit`). La documentación es la última
publicada; la versión fijada es Paraglide 2.27.0: lo que dependa de ella se comprueba al implementar.

## D-01. Direcciones por idioma

- **Decisión**: parámetro opcional de SvelteKit `[[lang=publicLocale]]` solo en las páginas públicas; `resolve()` con `lang`.
- **Motivo**: el enrutado sigue siendo el del framework; `/ja/precios` da 404 sin código.
- **Alternativa**: estrategia `url` de Paraglide (`urlPatterns`, `routeStrategies`, `reroute` en `src/hooks.ts`,
  `localizeHref`). Documentada y válida, descartada por lo expuesto en ADR 0016. `paraglideMiddleware` solo redirige con la
  estrategia `url` y, por defecto, con `Sec-Fetch-Dest: document`.
- **Por comprobar**: tipado de `resolve('/[[lang=publicLocale]]/precios', { lang })` en la versión instalada.

## D-02. Cómo recibe Paraglide el idioma

- **Decisión**: `strategy: ['custom-request', 'baseLocale']`; en servidor, `defineCustomServerStrategy` lee
  `getRequestEvent().locals.locale`; en cliente, `defineCustomClientStrategy` lee `document.documentElement.lang`, que el
  layout raíz actualiza antes de repintar (`{#key}`) cuando cambia `data.locale`.
- **Motivo**: una sola precedencia, la nuestra; `paraglideMiddleware` aísla el idioma por petición.
- **Alternativa**: estrategias `cookie` y `preferredLanguage`: no contemplan la cuenta, la administración ni la reserva
  distinta de la API.
- Fuera de una petición (tareas, correos) se pasa `m.clave({}, { locale })`.

## D-03. Activación de idiomas

- **Decisión**: un idioma está activo si figura en `locales` de `project.inlang/settings.json`. El servidor pasa esa lista a
  `resolveLocale`, al selector, al matcher de rutas y a la comprobación de textos.
- **Motivo**: una sola fuente; preparar `en.json` antes de activarlo no tiene efecto.
- Reserva para un idioma no admitido: `en` si está activo; si no, `es`.

## D-04. Textos completos

- **Decisión**: `scripts/verify-messages.mjs` en `lint`, `verify:batch` y CI: claves presentes en cada idioma activo (salvo
  los prefijos solo de administración), mismas variables, plurales con `other`, sin claves sobrantes.
- **Motivo**: la compilación no garantiza por sí sola ID-FR-008.
- Plurales con variantes del formato de mensajes (`local x = count: plural`, `match`), que usa `Intl.PluralRules`.

## D-05. Formatos

- **Decisión**: `$lib/format` recibe una etiqueta BCP 47 obligatoria: `idioma-región` del navegador si coincide el idioma; si
  no, `es-ES`, `en-GB`, `fr-FR`, `de-DE`, `it-IT`, `pt-PT`, `hi-IN`. Administración, `es-ES`. Zona `Europe/Madrid`.
- Implementado en el lote 1: mientras solo haya un idioma activo no se usa la región del navegador (`es-ES` para todos), para
  que los lotes anteriores al 7 no cambien lo que ve nadie. Con dos o más activos se aplica la regla de arriba.

## D-06. Contenido traducible

- **Decisión**: columna JSON `translations` en cada tabla dueña; el español se queda en las columnas actuales.
- **Alternativa**: tabla central de traducciones: obliga a una funcionalidad transversal que todas leerían.

## D-07. Legales

- **Decisión**: tabla de solo inserción `legal_translations` (vale la última por versión e idioma); el texto español y su
  `content_hash` no cambian, así que no se dispara la reaceptación.

## D-08. Tipos para la equivalencia

- **Decisión**: tabla `currency_rates`, separada de `fx_rates` (que interviene en cobros). Mismo adaptador `ecb`, con una
  consulta de todas las monedas contra el euro, una vez al día.
- **Por comprobar al implementar**: la clave de la serie con la moneda vacía en la API del BCE, con respuesta grabada en el
  simulador. Las monedas que el BCE no publica no tienen equivalencia.

## D-09. Fuente devanagari

- **Decisión**: subconjunto devanagari de Poppins, alojado en `static/fonts/poppins/`, declarado en una familia que solo se
  usa bajo `:lang(hi)`. El nombre «हिन्दी» del selector usa la fuente del sistema, para no descargarla en otros idiomas.

## D-10. Cambio de idioma y formularios a medias

- **Decisión**: el menú de idioma avisa en texto visible de que cambiar vacía los formularios de la página. Funciona sin
  JavaScript.

## D-11. Buscadores y redirección

- **Decisión**: sin prefijo, solo redirige (303) una elección guardada, la cuenta o una preferencia declarada distinta de
  `es`; con `Vary: Accept-Language, Cookie` y `Cache-Control: private`. Sin `Accept-Language`, se sirve la pedida.
