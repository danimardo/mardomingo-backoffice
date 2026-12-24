# 0016. Idiomas: prefijo opcional en las rutas públicas y resolución propia

## Estado

Aceptado (2026-12-24, spec 007; decisiones de producto del propietario).

## Contexto

La web pasa a siete idiomas. Solo las páginas públicas tienen dirección por idioma; el acceso, el panel y la API
conservan la suya; la administración es siempre en español. El idioma depende de la dirección, de una elección
guardada, de la cuenta y del navegador, con reservas distintas en la web (inglés) y en la API sin indicación (español).

## Decisión

1. Las rutas públicas van bajo el parámetro opcional de SvelteKit `[[lang=publicLocale]]`; los enlaces siguen usando
   `resolve()`, con el parámetro tipado. No se usa la estrategia `url` de Paraglide ni `reroute`.
2. La resolución del idioma es una función pura propia (`$lib/shared/locale.ts`). Paraglide solo recibe el resultado,
   mediante una estrategia propia (`custom-`) y `paraglideMiddleware`, que aísla cada petición.
3. El paso de idioma de `handle` va después de la sesión, porque puede usar el idioma de la cuenta.

## Alternativas consideradas

- Estrategia `url` de Paraglide con `urlPatterns`, `routeStrategies`, `reroute` y `localizeHref`: cubre los prefijos,
  pero obliga a envolver `resolve()` (prohibido por la constitución), mete la precedencia en la configuración del
  compilador y sus redirecciones dependen de `Sec-Fetch-Dest`. Añade piezas sin ahorrar la resolución propia.
- Prefijo en todas las direcciones: rompe los enlaces que usan las apps y lo descartó el propietario.
- Duplicar las rutas públicas por idioma: siete copias de cada `load`.

## Consecuencias

- La redirección de una dirección sin prefijo, `hreflang` y el mapa del sitio son código propio.
- Todo enlace a una página pública pasa el parámetro de idioma; el compilador de tipos señala los que falten.
- El navegador recibe el idioma desde el servidor; un cambio de idioma entre páginas obliga a volver a pintar.
