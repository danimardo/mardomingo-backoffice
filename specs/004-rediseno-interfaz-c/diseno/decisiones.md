# Decisiones del dueño (Daniel) — 21 dic 2026

Respuestas a lo que pidió el agente de la aplicación. Tienen autoridad de **aprobación del propietario** para los cambios de contrato.

| Punto                                                                    | Decisión                                                                                                        |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| D1 Campos cortos en fila                                                 | **Aprobada**                                                                                                    |
| D2 Barra lateral en administración                                       | **Aprobada**; se implementa en esta misma entrega                                                               |
| D3 Principal de administración a 78 rem                                  | **Aprobada**                                                                                                    |
| D4 Filas plegables en Economía y Protecciones                            | **Aprobada**                                                                                                    |
| D5 Portada a 62 rem y fichas a 56 rem                                    | **Aprobada**                                                                                                    |
| Token `--surface-selected`                                               | **Aprobado** (añadir a `tokens.css`, claro y oscuro; valores en `propuestas-cambio-formal/tokens.propuesta.md`) |
| Token `--border-warning`                                                 | **Aprobado** (ídem)                                                                                             |
| Filas nuevas en `design-catalog-ACTIVOS.md`                              | **Aprobadas** para cada componente promovido; `verify:catalog` debe pasar                                       |
| Pantallas sin captura (ver `especificaciones/plantillas-sin-captura.md`) | **Conservar contenido actual y aplicar los principios con la plantilla indicada**                               |

## Contradicción README / principios (punto E)

Queda resuelta: **manda el README.** La barra lateral de administración, los anchos de D3 y D5 y las filas plegables van en la misma entrega, porque D1–D5 ya están aprobadas. Como la barra lateral exige tocar el contrato, el agente edita `docs/ui/arquitectura-visual.md` (§6 «sin Sidebar» y la tabla de anchos) con el texto de `propuestas-cambio-formal/arquitectura-visual.propuesta.md`.

## Respuestas a los puntos F y G

- **F · Error de contraseñas en registro:** se **conserva lo ya implementado**: «Las contraseñas no coinciden.». La maqueta usaba «Las dos contraseñas deben ser iguales.»; es solo un texto de ejemplo.
- **G1 · Tamaño mínimo de `rc-big` a 320 px:** medido con las capturas. A 320 px el saldo se renderiza a 52 px en una caja de 246 px y no desborda. Con saldos de 7–8 cifras («12.345.678») hay que comprobarlo en la app; si no cabe, bajar a 2.5rem con `clamp()`. El saldo nunca se parte en líneas (`white-space: nowrap`).
- **G2 · Otros bloques de cristal:** **ninguno.** Solo cabecera, pie, menús y desplegables, `BalanceHero` y `LandingHero`.
- **G3 · Administración en móvil:** la barra lateral pasa a una **barra horizontal con desplazamiento** encima del contenido (patrón de `Admin-resumen-movil` y `Admin-economia-movil`; ver capturas `admin-*__movil.png`).
- **G4 · Estados (carga/vacío/error/sin permiso):** aplica la regla general de `00-principios.md` §8. Solo hay diseño específico donde hay captura (`panel-resumen-vacio`, `panel-movimientos-vacio`, `publicas-registro-error`).
- **G5 · Marca de la casilla:** se dibuja **con CSS** (`appearance: none` + pseudoelemento), sin icono del sistema ni `Icon`.

## Texto de las maquetas (punto D)

- Los textos de las **8 funciones «Bajo el capó»**, las **5 preguntas frecuentes** y las columnas/datos de **Consumo, Facturas y Precios**: **se conservan los de la web actual.** La maqueta usa marcadores («Función n», «Pregunta n de 5») que se sustituyen por los textos reales.
- **Privacidad, Cookies y Uso aceptable** usan exactamente la plantilla de Términos (`especificaciones/publicas/legal.md`).
- Todos los datos de las capturas (emails, importes, fechas) son **ejemplos**, no definitivos.
