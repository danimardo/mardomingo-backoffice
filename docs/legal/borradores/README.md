# Borradores legales

**Nada de esta carpeta está publicado ni revisado por un profesional.** La web muestra lo que se haya publicado en la administración; en una instalación sin publicaciones, el texto provisional sembrado (versión `2026-10-11`).

## Ficheros

| Documento                 | Clave               | Español (vincula)           | Inglés                         | Estado                                    |
| ------------------------- | ------------------- | --------------------------- | ------------------------------ | ----------------------------------------- |
| Privacidad                | `privacy`           | `privacidad.md`             | `en/privacidad.md`             | actualizado el 2026-12-27                 |
| Términos                  | `terms`             | `terminos.md`               | `en/terminos.md`               | actualizado el 2026-12-27                 |
| Cookies                   | `cookies`           | `cookies.md`                | `en/cookies.md`                | actualizado el 2026-12-27                 |
| Uso aceptable             | `aup`               | `uso-aceptable.md`          | `en/uso-aceptable.md`          | versión 0.1, sin revisar contra el código |
| Renuncia al desistimiento | `withdrawal_waiver` | `renuncia-desistimiento.md` | `en/renuncia-desistimiento.md` | versión 0.1, sin revisar contra el código |

Privacidad, términos y cookies reúnen los borradores de invitaciones (spec 009), idiomas y monedas (spec 007) y foto y primeros pasos (spec 011).

## Antes de publicar

1. Rellena todos los huecos `[pendiente: …]` de los seis ficheros actualizados. La web publica el texto tal cual, con los corchetes. Si un hueco no aplica, borra la frase.
2. Borra el primer párrafo (`BORRADOR: NO VIGENTE…`) de cada fichero.
3. Aplica cada cambio en los dos idiomas.
4. Comprueba que las cifras coinciden con las de la administración (límites, saldo mínimo, deuda, tope diario, edad): el texto usa los valores por defecto, que se pueden cambiar desde el panel.
5. No añadas tablas ni citas (`>`): el conversor de la web solo admite encabezados, párrafos, listas, enlaces, énfasis y código. No añadas un título de nivel 1: la página ya lo pone.
6. Los borradores 0.1 de uso aceptable y renuncia no cumplen esas reglas (llevan cita, título y notas para el revisor): hay que limpiarlos antes de publicarlos.

## Cómo publicar el español

Entra como administrador en `/admin/legal`, tarjeta «Publicar una versión». Repite para cada documento:

1. **Documento**: `privacy`, `terms` o `cookies`.
2. **Versión (fecha de publicación)**: la fecha del día en formato `AAAA-MM-DD`. No se puede repetir para el mismo documento ni editar después; anótala para el inglés.
3. **Contenido en Markdown**: pega el fichero en español completo.
4. **Exige que cada persona lo acepte de nuevo**:
   - `privacy` y `terms`: decisión del propietario. Marcada, bloquea IA y sincronización hasta que cada cuenta acepte, y no envía correo. Sin marcar, avisa por correo a todas las cuentas verificadas. Como el texto sembrado no tiene valor legal, se recomienda marcarla en la primera versión real.
   - `cookies`: sin marcar. No está entre los documentos que se exigen a las cuentas, así que marcarla no bloquea a nadie y además suprime el correo de aviso.
5. Marca **Confirmo que quiero publicar esta versión** y pulsa **Publicar**.
6. Abre `/privacidad`, `/terminos` o `/cookies` y revisa el resultado.

## Cómo publicar el inglés

Después del español, en la misma pantalla, tarjeta «Publicar la versión inglesa»:

1. **Documento que se traduce**: la misma clave.
2. **Versión que se traduce**: la misma fecha que acabas de publicar.
3. **Texto en inglés (Markdown)**: pega el fichero de `en/`.
4. **Motivo**: por ejemplo, «Traducción inicial».
5. Marca **Confirmo la publicación del inglés** y pulsa **Publicar inglés**.

No crea versión, no pide aceptar ni envía correo. Para corregirlo se publica otra vez. Sin inglés, quien use otro idioma ve el español con un aviso.

## Requisitos antes de desplegar

- **Cookies con `mm_currency`**: publicada **antes** de desplegar la equivalencia de monedas (spec 007, `docs/operaciones/migraciones.md`, migración 0028).
- **Privacidad con la foto de perfil**: publicada **antes** de desplegar la foto (spec 011, lote 6).
- **Cookies con `mm_locale`**: como tarde justo después de desplegar el inglés (`docs/operaciones/puesta-en-produccion.md`). El borrador ya la incluye.
- **Inglés**: justo después de desplegar la spec 007. Si la versión desplegada todavía no tiene la tarjeta «Publicar la versión inglesa», publica el español antes y el inglés de esa misma versión después del despliegue.
- **Invitaciones**: su texto necesita revisión antes de invitar a personas reales (spec 009).
- **LexVox**: `docs/operaciones/privacidad-ia.md` marca como bloqueantes para su lanzamiento varios puntos sin verificar (proxy, retención de copias, condiciones de Google).
- **Apertura al público**: publicar también uso aceptable y renuncia, hoy provisionales.

## Pendiente en el código (no se ha tocado)

La página `/cookies` pinta bajo el documento su propia tabla (`src/routes/(web)/(public)/[[lang=publicLocale]]/cookies/+page.svelte`), que no incluye `mm_currency` y nombra la cookie de sesión sin el prefijo `__Secure-`.

## Notas para el revisor

- Comprobado contra el código, no contra el servidor desplegado. Sin verificar: nombre real de la cookie de sesión en producción, qué guarda Turnstile, registros del proxy, regiones de Mistral y Backblaze y condiciones de los proveedores.
- La casilla de compra de la web dice «Entiendo que, al comprar créditos que se consumen de inmediato, renuncio a mi derecho de desistimiento.». `renuncia-desistimiento.md` propone otra redacción: hay que unificarlas.
- El adaptador de voz de OpenAI sigue en el código sin operación que lo use (ADR 0014), por eso OpenAI no figura como destinatario. Si se activa, hay que añadirlo.
- Las direcciones IP de registro y de aceptaciones se conservan tras borrar la cuenta y ninguna tarea las purga: falta fijar el plazo y después implementarlo.
