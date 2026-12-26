# Investigación

Consultado en Context7 el 2026-12-24 (`/generaltranslation/paraglide-js`, `/sveltejs/kit`). La documentación es la última
publicada; la versión fijada es Paraglide 2.27.0: lo que dependa de ella se comprueba al implementar.

## D-01. Direcciones por idioma

- **Decisión**: parámetro opcional de SvelteKit `[[lang=publicLocale]]` solo en las páginas públicas; `resolve()` con `lang`.
- **Motivo**: el enrutado sigue siendo el del framework; `/ja/precios` da 404 sin código.
- **Alternativa**: estrategia `url` de Paraglide (`urlPatterns`, `routeStrategies`, `reroute` en `src/hooks.ts`,
  `localizeHref`). Documentada y válida, descartada por lo expuesto en ADR 0016. `paraglideMiddleware` solo redirige con la
  estrategia `url` y, por defecto, con `Sec-Fetch-Dest: document`.
- **Comprobado** (lote 3, SvelteKit 2.70.3): los parámetros solo tipan con el id de ruta completo,
  `resolve('/(web)/(public)/[[lang=publicLocale]]/precios', { lang })`; sin los grupos se toma por una dirección y no
  admite parámetros. En ejecución los grupos se descartan y, sin `lang`, sale la dirección actual.
- El tipo `Pathname` sigue admitiendo `resolve('/precios')`, así que el compilador **no** señala un enlace sin idioma (ADR
  0016, «Consecuencias», lo daba por hecho). Lo cubre `tests/architecture/public-links.test.ts`.
- Con un solo idioma activo las páginas no publican `canonical` ni `alternate`, y el mapa del sitio no cambia.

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
- La forma general de un plural es `*` (comprobado en el código compilado por la 2.27.0): `other` es una categoría de\n `Intl.PluralRules` y no recoge `many`.\n- Plurales con variantes del formato de mensajes (`local x = count: plural`, `match`), que usa `Intl.PluralRules`.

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

## Inventario de textos y formatos fuera de administración (T011, lote 2)

Revisados `src/routes/(web)/`, `src/lib/components/`, `src/lib/server/` y `src/lib/schemas/` (texto de las plantillas Svelte y
atributos visibles con el analizador de Svelte; cadenas, concatenaciones y formatos con búsqueda de patrones).

Literales y textos compuestos en el código, pasados a `messages/es.json`:

- `components/ui/ConfirmationSummary.svelte`: cinco literales (hoy sin ningún uso en la aplicación).
- `routes/(web)/panel/movimientos/exportar/+server.ts`: «filtros no válidos».
- `routes/(web)/panel/comprar/[paymentId]/+page.svelte`: precio e IVA unidos en el código.
- `routes/(web)/(public)/precios/+page.svelte`: nombre de operación y app unidos en el código.
- `components/apps/PanelMockup.svelte`: `aria-label` unido en el código.
- `server/features/notifications/emails/layout.ts`: «etiqueta: enlace» y los dos puntos de la cita.
- `routes/+error.svelte` y `hooks.server.ts`: los dos puntos tras «Código de referencia».

Plurales (variantes con `*` como forma general): espera por límite de peticiones y bloqueo de acceso, cifras en créditos
(paquete, saldo, por euro, bienvenida, invitación, pérdida al borrar, minuto de dictado), días de caducidad y de inactividad,
documentos pendientes y ejemplos de la página de precios. En español solo cambia lo que antes salía mal con 1 («1 créditos»,
«documento(s)», «unas 1 horas»). Sin plural: la edad mínima y la longitud de la contraseña, que no pueden valer 1.

Formatos con `es-ES` fijo, ahora con la etiqueta de la petición: `lib/format/{credits,dates}.ts`,
`components/payments/format.ts`, `components/ui/{BarChart,ChartContainer}.svelte`, precios, bienvenida y el orden por nombre
de `features/apps/presenters.ts` y `server/web/{delete-account,used-apps}.ts`. `lib/format/labels.ts` no formatea cifras ni
fechas: no cambia.

Se quedan en español a propósito: administración (incluidos sus `toLocaleString`), los correos al administrador, los CSV, los
textos de la API fuera de los errores (voces), el contenido sembrado que se edita en administración (lote 5) y los correos a
usuarios hasta el lote 4. `server/web/price-examples.ts` no tiene textos: solo calcula cifras.

## D-12. El inglés queda activo al desplegar (lote 7)

- **Decisión del propietario (2026-12-24)**: los idiomas compilados (`project.inlang/settings.json`) se ofrecen desde el
  despliegue. No dependen de que se hayan publicado la política de cookies ni los textos legales, y no hay interruptor en
  administración. Sustituye a la condición previa del plan y de T057.
- **Consecuencia**: integrar en `main` y desplegar activa el inglés. Justo después, el propietario publica la política de
  cookies (que debe nombrar `mm_locale`) y, cuando quiera, los legales en inglés; mientras, se ven en español con un aviso.
- Los anuncios y los nombres de operaciones y voces que consumen las apps de escritorio siguen en español.

## T054. JavaScript del cliente al activar el inglés (medido el 2026-12-24)

Suma de `build/client/_app/immutable/**/*.js` (163 ficheros), mismo código con `locales` `["es"]` y `["es", "en"]`:

| Idiomas | Sin comprimir | gzip      |
| ------- | ------------- | --------- |
| es      | 654.838 B     | 238.083 B |
| es, en  | 696.536 B     | 254.505 B |

+41,7 KB (+16,4 KB en gzip, +6,9 %). Son todos los ficheros del cliente, no lo que descarga una página.

## T063. Francés, alemán, italiano y portugués (lote 8, 2026-12-25)

JavaScript del cliente (suma de `build/client/_app/immutable/**/*.js`), con la misma medida que T054:

| Idiomas                | Sin comprimir | gzip      |
| ---------------------- | ------------- | --------- |
| es, en                 | 696.536 B     | 254.505 B |
| es, en, fr, de, it, pt | 898.045 B     | 318.960 B |

+201,5 KB (+64,5 KB en gzip, +25 %) sobre español e inglés, unos 50 KB (16 KB en gzip) por idioma. Son todos los ficheros del
cliente, no lo que descarga una página.

Desajustes corregidos en componentes centrales al revisar capturas a 320 y 1280 px: las pestañas de la portada no se partían
(`FeatureTabs`), los nombres de la maqueta del panel pisaban las barras (`PanelMockup`), y las etiquetas de campo, los chips y
los valores de `StatCard` se salían con palabras largas (`TextField`, `Chip`, `StatCard`, solo en pantallas estrechas los dos
últimos; en `StatCard`, solo los valores marcados con `wrap`: las cifras no se parten).

La calidad de las traducciones **no está verificada por hablantes nativos**.

## T067. Hindi (lote 9, 2026-12-25)

| Idiomas                    | Sin comprimir | gzip      |
| -------------------------- | ------------- | --------- |
| es, en, fr, de, it, pt     | 898.045 B     | 318.960 B |
| es, en, fr, de, it, pt, hi | 966.049 B     | 344.313 B |

+68 KB (+25 KB en gzip). Con los siete idiomas el JavaScript del cliente es un 47 % mayor que solo en español e inglés
(+35 % en gzip). Si molesta, la salida es la compilación por idioma de Paraglide (ver riesgos del plan); no se ha hecho.

Fuente: subconjunto devanagari de Poppins (400 a 700, OFL) de `@fontsource/poppins` 5.3.1, el mismo origen que el latino
(el fichero latino coincide byte a byte), unos 39 KB por peso. La familia `Poppins Devanagari` solo está en la pila bajo
`:root:lang(hi)`. Capturas a 320 y 1280 px revisadas: sin recortes ni solapes. Traducción **no verificada por hablantes
nativos**; las formas de género se escriben «करता/करती».

## Lote 10: comprobaciones (2026-12-26)

- **Clave de serie del BCE** (D-08, resuelta): la documentación de la API de datos («Syntax definition») dice que una dimensión
  se comodina omitiendo su valor, con `D..EUR.SP00.A` como ejemplo de «todas las divisas diarias contra el euro». La respuesta
  grabada (`tests/fixtures/ecb/reference-rates.csv`) trae 44 series, incluidas las que ya no se publican, con su última fecha:
  las oculta la regla de los 7 días.
- **Fichas de apps**: hoy ninguna muestra un precio, así que en ellas no hay cifra orientativa que añadir.
