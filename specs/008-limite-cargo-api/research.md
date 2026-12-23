# Research: decisiones de diseño de la 008

## D-01 · Lo absorbido por el límite va en una columna propia

- **Decisión**: `ai_operations.limit_absorbed_micro` (entero, 0 por defecto). `absorbed_micro`/`absorbed_reason` no cambian.
- **Motivo**: una operación puede tener a la vez recorte y `debt_cap` y cada parte se registra con su causa (LC-FR-14). Es un
  `ADD COLUMN`: no recrea la tabla y una imagen anterior sigue funcionando.
- **Descartado**: añadir `request_limit` al enumerado (obliga a recrear la tabla y solo admite una causa por fila).

## D-02 · La cadena de una clave se deduce, sin columna de enlace

- **Decisión**: la ejecución de pago es la fila de esa clave con reserva (`hold_micro`); las repeticiones gratuitas y los rechazos
  nunca reservan. La cadena son las filas consecutivas (cada salto dentro de la ventana) hasta la primera con reserva. Si esa fila
  quedó `undelivered` y no hay entrega, el reintento es gratuito (LC-FR-16).
- **Motivo**: sin migración y válido para filas anteriores al despliegue.
- **Límite conocido**: si el administrador acorta `idempotency_window_minutes` con una cadena abierta, el enlace puede perderse;
  se sigue cobrando como antes del cambio.

## D-03 · El rechazo por límite deja fila `rejected`, como los demás rechazos por coste

Orden: idempotencia, validación, frecuencia, `OPERATION_TOO_EXPENSIVE`, límite de la petición, reserva. Una repetición gratuita no
se rechaza por límite. Una fila rechazada no reserva, así que no altera la cadena (D-02) ni el cobro posterior (LC-FR-10).

## D-04 · Indicador `supportsMaxChargeMicro`

Campo booleano en la raíz de `/app/status`, compuesto en `server/api/app-status.ts`. `schemaVersion` sigue en 1.

## D-05 · Numeración en `Historias.md`

`BE-FR-105` (cargo conocido y reintentos), `106` (límite por petición) y `107` (descubrimiento y estadísticas). Otra rama en
curso podría tomar los mismos números: se renumera al integrar.

## Riesgos que asume el propietario (sin cambiar lo decidido)

- Mientras no haya entrega, los reintentos gratuitos se pueden encadenar (cada intento renueva la ventana) y llamar al proveedor
  cada vez. La clave no mira el cuerpo ni la operación (regla anterior), así que también con otro contenido. Lo acotan la frecuencia
  por minuto y el freno global; el coste queda registrado como absorbido.
- El máximo no se aplica a una repetición gratuita.
- La estimación de chat se basa en caracteres por token: con límites ajustados se absorberá más.

## Observado y no tocado

- `OPERATION_TOO_EXPENSIVE` no envía `details.estimatedMicro` ni `maxMicro`, aunque `Historias.md` BE-FR-72 CA1 y el contrato los
  anuncian. Es anterior a esta funcionalidad.

## Análisis de consistencia (speckit-analyze, 2026-12-23)

Cobertura: LC-FR-01 a 16 tienen tarea; sin tareas huérfanas; sin conflictos con la constitución. Hallazgos:

| Gravedad | Hallazgo                                                                                   | Tratamiento                                                                |
| -------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Baja     | La spec decía «Draft (una decisión pendiente)» y ya está decidida (LC-FR-16).              | Estado corregido.                                                          |
| Baja     | La spec daba el defecto de `debt_cap` por no reproducido.                                  | Anotado como corregido.                                                    |
| Media    | LC-FR-12 («igual que hoy») frente a LC-FR-16 (reintento gratuito tras repetición fallida). | Manda la decisión del propietario; la diferencia solo favorece al usuario. |
| Baja     | `OPERATION_TOO_EXPENSIVE` sin `details` (anterior).                                        | Fuera de alcance.                                                          |

## Verificación (2026-12-23, Windows, en serie, con otros trabajos en la máquina)

| Orden                                        | Resultado                                                                                                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `verify:batch` (comparando contra `5e281bf`) | Superado en la última pasada (2490 tests, 2 omitidos; dominio de `ai` al 100 %).                                                                                                                 |
| `test:coverage`                              | Con fallos por carga: 2 tests de `email-timing` en una pasada y 1 _timeout_ de `seed-lexvox-local` en otra; aislados pasan (4/4 y 7/7). Sin umbrales incumplidos (líneas 93,37 %, ramas 85,9 %). |
| `test:http`                                  | 523/523.                                                                                                                                                                                         |
| `lint`, `build`                              | Correctos.                                                                                                                                                                                       |
| Playwright                                   | No ejecutado: lo hace la sesión que integra.                                                                                                                                                     |
