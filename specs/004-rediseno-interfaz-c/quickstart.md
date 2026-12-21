# Quickstart: validación del rediseño (dirección C)

Guía de comprobación por lote. Se ejecuta **en serie** (no check, lint y tests a la vez) y se anota el tiempo de cada paso. Referencias: [spec.md](./spec.md), [contracts/ui-contract.md](./contracts/ui-contract.md), `diseno/GUIA-MIGRACION.md` §7.

## 0. Línea base (antes del primer cambio)

```bash
pnpm check && pnpm lint && pnpm lint:tokens && pnpm verify:catalog && pnpm test && pnpm test:http
pnpm build && pnpm exec playwright test --project=chromium e2e/accounts.spec.ts e2e/no-js.spec.ts e2e/a11y.spec.ts
```

Anotar qué falla ya antes del cambio (no se atribuye al rediseño).

## 1. Por cada lote (L-A … L-F)

```bash
pnpm verify:batch          # Prettier, catálogo aislado, lint:changed, check, arquitectura, tests afectados y dominio
pnpm lint:tokens
pnpm verify:catalog        # cada componente promovido con su fila en ACTIVOS.md
```

## 2. Escenarios de validación (resumen; el detalle sale en `tasks.md`)

| Escenario                                      | Cómo                                                                                                              | Resultado esperado                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Acceso y registro                              | E2E `accounts`, `no-js`, `verificacion`; abrir `/registro` a 390 y 1440 px, claro y oscuro                        | Campos con su ancho, casillas con marca, error de contraseñas distintas    |
| Saldo en móvil                                 | Componente `BalanceHero` y E2E del panel a 320 px con 0, normal y 12.345.678,90                                    | Sin partir, sin desbordar                                                  |
| Tablas en móvil                                | E2E de Movimientos, Consumo, Facturas y Sesiones a 390 px                                                          | Cada fila es una tarjeta con etiqueta y valor                              |
| Administración con barra lateral               | E2E de las 14 pantallas en 1440 y 390 px; cambiar `ADMIN_NAV_STYLE` a `'tabs'` y repetir el humo                  | Un clic a cualquier sección; `PanelNav` restaurable                        |
| Economía y Protecciones plegables              | E2E sin JavaScript: abrir una fila, cambiar un valor, error → fila abierta con mensaje                            | Cambio guardado; altura total menos de la mitad                            |
| Filtros por GET                                | E2E de Usuarios, Auditoría y Facturación sin JavaScript                                                           | Filtra y conserva la URL                                                   |
| Preferencias del dispositivo                   | `emulateMedia` con `reducedMotion`, `forcedColors`, `contrast: more` y transparencia reducida (E2E de a11y)       | Sin cortes; cristal sólido; contraste AA                                   |
| Zoom 200 % y 320 px                            | E2E de matriz UX con viewport 640×… y escala 2                                                                     | Sin solapes ni desbordes horizontales                                      |
| Texto real, no marcadores                      | Revisión de la portada, FAQ, Consumo, Facturas y Precios contra los textos actuales                               | Ningún «Función n» ni «Pregunta n de 5»                                    |

## 3. Cierre (L-G)

```bash
pnpm validate                      # check, lint, test:coverage, build y test:e2e
pnpm test:e2e:cross-browser        # Chromium, Firefox, WebKit y WebKit móvil
pnpm test:trace                    # CA y UX-xx sin test
pnpm exec playwright test e2e/capturas.visual.ts   # SOLO en el contenedor oficial de Playwright; regenerar y revisar capturas
```

Además: `cmp Historias.md F:\Apps\secretario2\docs\v4-backend-spec.md` sin diferencias.

## 4. Informe final (RD-FR-29)

Qué se hizo, qué no, qué queda verificado, cada comprobación de UX como **comprobado / pendiente / no verificable / no aplica**, y los puntos conocidos como no verificables aquí (lectores de pantalla reales, prueba con personas, regresión visual fuera del contenedor).
