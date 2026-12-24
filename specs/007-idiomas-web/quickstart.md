# Guía de validación

Orden habitual, sin solapar: `pnpm check`, `pnpm lint:changed`, `pnpm verify:batch`, `pnpm test`, y al cerrar un lote con
interfaz o rutas, `pnpm build`, `pnpm test:http` y `pnpm test:e2e`.

| Lote | Escenario                                                                            | Resultado esperado                                            |
| ---- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 1    | Suite actual con navegador `es-ES` y con `Accept-Language: ja`                       | Igual que antes (solo `es` activo)                            |
| 2    | Buscar `es-ES` y literales visibles fuera de administración                          | Cero                                                          |
| 3    | `/precios`, `/apps/{slug}`; `/en/precios` con solo `es`                              | 200; 404                                                      |
| 4    | Registrar, invitar y pedir recuperación; exportar datos                              | Correos con su `lang`; idioma en la exportación               |
| 5    | Anuncio con `en` y sin él                                                            | Reserva inglés y después español, con `lang`                  |
| 6    | Publicar el inglés de un documento ya aceptado                                       | No pide reaceptar                                             |
| 7    | Navegador en inglés y en japonés; selector sin JavaScript; API con `Accept-Language` | Inglés; el selector cambia y se recuerda; `message` en inglés |
| 8, 9 | Todas las pantallas a 320 px en cada idioma; red en `/precios` en español            | Sin desbordes; no se descarga la fuente devanagari            |
| 10   | Región US, IN, sin región y tipos de hace 8 días                                     | USD, INR, solo euros, solo euros                              |

Los escenarios de aceptación están en [spec.md](./spec.md) y los contratos en [contracts/locale.md](./contracts/locale.md).
