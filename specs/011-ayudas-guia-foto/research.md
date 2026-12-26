# Investigación y decisiones técnicas (spec 011)

## R1. Cómo se abre y se cierra la ayuda sin JavaScript

**Decisión**: atributo nativo `popover="auto"` con `<button type="button" popovertarget="…">`.
**Motivo**: según MDN (consultado por Context7 el 2026-12-24), un popover `auto` se abre desde su botón sin JavaScript, se cierra al
pulsar fuera o con Escape y al abrirse cierra los demás `auto`. Cumple AY-FR-002 sin código propio y sin tocar la CSP.
**Alternativas**: `<details>` (no se cierra fuera ni con Escape sin JavaScript); diálogo propio (código y pruebas de teclado);
`title`/tooltip (no sirve en móvil). Versiones mínimas (datos de compatibilidad de MDN, consultados el 2026-12-26): Chrome y Edge 114, Firefox 125, Safari y
Safari en iOS 17.
**Posición**: panel centrado (hoja inferior bajo 43,75 rem) con estilos de clase; sin posicionamiento por anclaje ni `style` en línea.

## R2. Dónde vive el contenido

**Decisión**: claves de Paraglide `help_<id>_{purpose,example,effects,recommended}` (usuario) y `admin_help_…` (administración), agrupadas
en módulos puros por pantalla en `src/lib/help/<area>.ts`, con funciones que devuelven `HelpContent`. El componente recibe el dato.
**Motivo**: entra en la comprobación de idiomas de la 007 (`admin_` queda fuera), sin mensajes resueltos a nivel de módulo y sin que
las páginas de usuario carguen los textos de administración.
**Alternativas**: tabla en BD editable (no pedida); búsqueda dinámica por nombre de clave (impide eliminar código no usado).
Los parámetros de configuración reutilizan `admin_economy_explain_*`, y su «recomendado» sale de `DEFAULT_SETTINGS` (no se copia).

## R3. Prueba que impide campos sin ayuda

**Decisión**: test de arquitectura que analiza con `parse` de `svelte/compiler` (ya dependencia) todos los `.svelte` de `routes/` y
`components/`: cada componente de campo lleva `help`; cada `input`/`select`/`textarea` nativo (no oculto ni botón) tiene un `FieldHelp`
para su `id`; cada tarjeta del panel lleva `help`; no sobran entradas en `src/lib/help/`; y cada clave de `SETTING_SCHEMAS` tiene ayuda.
Mientras duran los lotes 1 a 3 hay una lista de ficheros pendientes que solo puede menguar; el lote 3 la deja vacía y la borra.
**Alternativa**: `help` obligatorio en el tipo (rompe todos los usos de golpe y no ve los controles nativos).

## R4. Almacenamiento de la foto

**Decisión**: BLOB en una tabla propia `profile_photos` de `accounts` (ADR 0017).
**Motivo**: Litestream ya lo respalda (30 días), se borra en la misma transacción que la cuenta, sin ficheros huérfanos ni volumen o
copia nuevos. Una imagen WebP de 256 px pesa del orden de decenas de KB (estimación, sin medir).
**Alternativas**: ficheros en `/data` (hay que respaldarlos aparte y coordinar el borrado); almacenamiento de objetos (proveedor y
encargado de tratamiento nuevos).

## R5. Saneado de la imagen

**Decisión**: dependencia nueva de producción **`sharp` 0.35.6** (Apache-2.0, `engines` `>=20.9.0`, consultado en npm el 2026-12-24),
detrás de `$lib/server/adapters/image/`. Según su documentación (Context7, `/lovell/sharp`): por defecto elimina todos los metadatos y
convierte a sRGB; `autoOrient` aplica la orientación EXIF; `limitInputPixels` y `failOn: 'warning'` acotan entradas hostiles; hay
binarios precompilados para Linux x64 (glibc) y Windows x64.
**Proceso**: comprobar la firma de bytes (JPEG, PNG, WebP) **antes** de llamar a la biblioteca (nunca SVG ni GIF) → metadatos con
límite de 24 Mpx → orientar → recortar cuadrado → 256 × 256 → WebP. Solo el primer fotograma.
**Alternativas**: `ffmpeg`, ya en la imagen (decodificar imágenes hostiles en un proceso y orientación EXIF no garantizada en 7.1,
sin verificar); recortar en el navegador y confiar (sin JavaScript no hay recorte y el servidor no puede fiarse).

## R6. Encuadre circular

**Decisión**: mejora progresiva propia con `<canvas>`: `createImageBitmap(fichero)` (orienta según EXIF por defecto, MDN) dibujado en el
lienzo, arrastre, deslizador de acercamiento y flechas; se envían tres enteros (ppm) junto al **original**, y el servidor recorta.
**Motivo**: sin dependencia de cliente, sin `blob:` en la CSP y una sola ruta de saneado. Sin JavaScript: recorte central.

## R7. Primeros pasos

**Decisión**: estado calculado al cargar `/panel` componiendo las API públicas (`accounts`: inicio de sesión en app; `credits`: hay algún
movimiento `usage`; `payments`: hay compra completada y si la compra está disponible). Solo se persiste el cierre.
**Motivo**: los tres datos son permanentes hasta borrar la cuenta (`user_app_activity`, ledger y pagos); `ai_operations` se anonimiza a
los 24 meses y haría reaparecer la tarjeta, por eso no se usa.
**Descarga**: no hay dato por persona (el enlace va directo a GitHub; `release_downloads` son recuentos). Se deduce del inicio de sesión.

## Medida del HTML de economía y protecciones (T013, 2026-12-26)

Respuesta del build servido en local, con los datos sembrados del E2E.

| Ruta                  | Antes: bytes (gzip) | Después: bytes (gzip) |
| --------------------- | ------------------- | --------------------- |
| `/admin/economia`     | 67.294 (7.070)      | 189.789 (10.800)      |
| `/admin/protecciones` | 41.369 (4.337)      | 123.244 (7.217)       |

El HTML sin comprimir casi se triplica porque cada campo lleva su panel en el marcado (es lo que permite abrirlo sin
JavaScript). Comprimido son unos 3,7 KB y 2,9 KB más en dos pantallas que solo usa la administración: se acepta.

## Medida de memoria y tiempo y máximo de píxeles (T042, 2026-12-26)

Imagen plana, un proceso de Node en Windows por formato, con `sharp` 0.35.6 sin caché (partida: 65–72 MB).

| Formato | 8000 × 5000 (40 Mpx): tiempo y pico | 6000 × 4000 (24 Mpx): tiempo y pico |
| ------- | ----------------------------------- | ----------------------------------- |
| JPEG    | 79 ms, 154 MB                       | 78 ms, 126 MB                       |
| PNG     | 58 ms, 151 MB                       | 70 ms, 125 MB                       |
| WebP    | 418 ms, 406 MB                      | 265 ms, 275 MB                      |

**Decidido por el propietario (2026-12-26): el máximo baja de 40 a 24 Mpx.** El WebP sigue siendo el peor caso (unos 210 MB de
más) y no hay cola que limite las subidas simultáneas; el límite es de 10 por cuenta y hora. Las fotos de 48 o 50 Mpx de los
móviles se reducen en el navegador (ver abajo); sin JavaScript se ve el aviso de dimensiones. No se ha medido en Linux ni con fotografías reales.

## Reducción en el navegador de las fotos de más de 24 Mpx (FP-FR-013)

`createImageBitmap` con `imageOrientation: 'from-image'` aplica el giro EXIF, un `canvas` la redibuja a 4096 px de lado largo y
`DataTransfer` la deja en el campo de fichero, así que el envío sigue siendo el formulario normal. No usa direcciones `blob:` ni
`data:`, por lo que la CSP no cambia. 4096 px dejan un recorte de más de 256 px con el acercamiento máximo (×4) en una foto 4:3.
La copia no lleva metadatos. Si el navegador no puede (sin memoria, sin `DataTransfer`), se envía el original y responde el
servidor. No se ha probado en móviles reales.

## Encuadre: deslizador nativo (T048)

El deslizador del catálogo (`design-catalog/forms/Slider.svelte`) necesita JavaScript propio, `div` con `role="slider"` y estilos en
línea, que la CSP no admite. Se usa `<input type="range">` nativo con los tokens, dentro de `PhotoCropper`.
