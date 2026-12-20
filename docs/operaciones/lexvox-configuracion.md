# Configuración de LexVox como app cliente de IA

Spec 002 (`specs/002-lexvox-ia-creditos/`), LV-FR-01, LV-FR-02, LV-FR-04. Producción está cerrada (ADR 0011): este procedimiento
se ejecuta primero contra una instancia local con simuladores y solo después, con autorización del propietario, en producción.
**Nada de esto lo crea la semilla**: lo configura el administrador desde el panel y queda auditado.

## 1. Antes de empezar

- La bienvenida a 0 (LV-FR-03) es otra tarea (rama aparte): sin ella, una cuenta nueva recibe créditos de regalo. Comprobar el ajuste
  `welcome_credits` en `/admin/predeterminados` antes de dar de alta la app.
- Los modelos de las 15 operaciones **no están aprobados** todavía: los de abajo son una propuesta de partida; el propietario los
  confirma. Todos deben existir en la caché de modelos (`model_cache`) con su precio, o la operación no publica tarifa (LV-FR-12).

## 2. Ajuste global previo

**Paso de despliegue (decisión del 2026-12-20: no cambia código ni el valor por defecto).** `ai_requests_per_minute` global debe ser
**≥ 120** (valor por defecto: 30): una app no puede superar el global. Subirlo con motivo en `/admin/predeterminados` (queda en la
auditoría) **antes de dar de alta la app `lexvox`**. Afecta a todas las apps hasta que cada una fije el suyo; si se quiere que
Secretario AI conserve 30, se fija ese valor en su propia app tras subir el global.

## 3. Crear la app

En `/admin/apps/nueva`:

| Campo               | Valor                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| Identificador       | `lexvox`                                                                         |
| Nombre              | `LexVox`                                                                         |
| Tipos de cliente    | `desktop`                                                                        |
| Orígenes permitidos | vacío (app de escritorio, sin CORS)                                              |
| `enforce_version`   | desactivado (no hay versión mínima hasta publicar la primera)                    |
| Esquema de sync     | al menos una categoría (el formulario lo exige; LexVox no sincroniza documentos) |

Ajustes propios de la app (pestaña de ajustes de la app):

| Ajuste                   | Valor   | Motivo                                                     |
| ------------------------ | ------- | ---------------------------------------------------------- |
| `ai_requests_per_minute` | 120     | traducción por lotes de un libro                           |
| `max_text_chars`         | 100 000 | capítulos largos (hoy el global es el mismo si no se toca) |
| `max_image_mb`           | 2       | imágenes de visión de hasta 2 MB                           |

## 4. Crear las 15 operaciones

Todas: `kind = chat`, modo **libre** (sin plantilla), activa, `timeoutMs` ≥ 180 000 por intento (el estado publica el total con
reintentos y respaldos), `maxCostMicro` suficiente para el peor caso (la reserva usa entrada real + tope de salida).

Claves: `{translate, glossary, vision, script, layout}_{eco, balanced, max}`.

| Tarea       | Temperatura | `maxOutputTokens` | Imagen de entrada |
| ----------- | ----------- | ----------------- | ----------------- |
| `translate` | 0,2         | 4 000             | no                |
| `glossary`  | 0,2         | 4 000             | no                |
| `vision`    | 0,2         | 4 000             | **sí**            |
| `script`    | 0,7         | 6 000             | no                |
| `layout`    | 0,2         | 4 000             | no                |

Modelo principal y de respaldo (**propuesta de partida; el propietario elige los definitivos en el panel**, decisión del 2026-12-20.
Nada de esta tabla se activa sola: hasta que él los asigne no hay modelo ni precio publicado). Cómo se obtiene el precio publicado de
cada fila: del **más caro entre principal y respaldos** (USD por millón de tokens, de `model_cache`) × tipo de cambio `fx_usd_eur`
(0,92 por defecto) × margen (×2,0 por defecto: global → app → operación) × 1.000 créditos por euro, **redondeado al alza**, por
entrada y por salida. Las columnas de coste y precio se rellenan al elegir los modelos, con las cifras que muestre el panel.

| Operación            | Modelo principal | Respaldo                   | Coste USD/MTok (entrada / salida) | Precio publicado µc/MTok (entrada / salida) |
| -------------------- | ---------------- | -------------------------- | --------------------------------- | ------------------------------------------- |
| `translate_eco`      | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `translate_balanced` | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `translate_max`      | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `glossary_eco`       | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `glossary_balanced`  | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `glossary_max`       | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `vision_eco`         | Mistral Small    | GPT-5.6 Luna (con imagen)  | pendiente de `model_cache`        | pendiente                                   |
| `vision_balanced`    | GPT-5.6 Luna     | Mistral Small (con imagen) | pendiente de `model_cache`        | pendiente                                   |
| `vision_max`         | Claude Haiku 5.5 | GPT-5.6 Luna (con imagen)  | pendiente de `model_cache`        | pendiente                                   |
| `script_eco`         | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `script_balanced`    | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `script_max`         | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `layout_eco`         | Mistral Small    | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |
| `layout_balanced`    | GPT-5.6 Luna     | Mistral Small              | pendiente de `model_cache`        | pendiente                                   |
| `layout_max`         | Claude Haiku 5.5 | GPT-5.6 Luna               | pendiente de `model_cache`        | pendiente                                   |

El respaldo de `vision_*` debe admitir imagen.

## 5. Comprobaciones

Equivalen a `quickstart.md`, fase 1:

1. `GET /api/v1/app/status` con `X-App-Id: lexvox` → 200 con las 15 operaciones, su `timeoutMs`, `kind: "chat"`, `supportsImageInput`
   solo en `vision_*`, los `limits` de la app y, con precios en la caché, el bloque `pricing`.
2. Registrar y verificar una cuenta: el saldo es 0 (cuando LV-FR-03 esté integrada) y `GET /me` no muestra bolsa de bienvenida.
3. Entrar con la misma cuenta desde `lexvox` y desde `secretario`: mismo saldo.

## 6. Resultado de la ejecución local (T010)

- **Comprobado** (pruebas automáticas contra SQLite real, no contra el panel): las 15 claves, su tipo y modo, temperaturas, imagen solo
  en visión, tiempo ≥ 180 s, límites y tarifa derivados (`src/lib/server/api/app-status.int.test.ts`), y el login de la misma cuenta
  desde las dos apps (`src/lib/server/features/accounts/lexvox-login.int.test.ts`).
- **No verificado**: los pasos del panel de administración recorridos a mano en una instancia local; el saldo 0 de una cuenta nueva
  (depende de LV-FR-03); los modelos reales y su precio en `model_cache`.

## 7. Claves de voz (fase 3, LV-FR-14 a LV-FR-17)

La voz usa dos proveedores. Sus claves van en el `.env` **local** o en las variables de Coolify, nunca en el repositorio:
`GEMINI_API_KEY` y `OPENAI_API_KEY` (ambas vacías en `.env.example`; solo cuentas de **pago**, cuyas condiciones no usan el contenido
para entrenar; la verificación de esas condiciones sigue sin hacer, T053).

- Sin las claves, las pruebas usan los simuladores de voz y los adaptadores reales quedan marcados «no verificado con el proveedor».
- Para comprobarlas con los proveedores reales, el propietario ejecutará `node scripts/verify-speech-providers.mjs`, que leerá el `.env`
  por sí solo y pedirá una frase corta a cada proveedor sin mostrar las claves. **Ese script aún no existe**: se crea con la fase 3
  (T058).
