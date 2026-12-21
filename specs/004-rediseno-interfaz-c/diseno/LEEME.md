# Rediseño Cuenta Mardomingo, dirección C — v2

Sustituye al paquete anterior (`mardomingo-rediseno-C/`).

## Qué cambia respecto a la v1

1. **Capturas reales** (`capturas/`, 123 PNG: 41 pantallas en claro 1440 px, oscuro 1440 px y móvil 390 px). Generadas de verdad en un navegador con el CSS del paquete y tus tokens; antes solo existían maquetas que no se abrían fuera del editor.
2. **HTML estáticos** (`html-estaticos/`, 41), sin dependencias del editor. Abren en un navegador normal.
3. **`decisiones.md`**: D1–D5, tokens y catálogo **aprobados** por el dueño; resolución de la contradicción README/principios (manda el README, todo en una entrega); respuestas a los puntos F y G y a los textos pendientes (D).
4. **`indice-pantallas.md`**: pantalla → ruta → especificación → captura → HTML → PDF (con la salvedad de que el PDF no contiene la dirección C del resto de pantallas).
5. **`especificaciones/plantillas-sin-captura.md`** (nuevo): la plantilla a usar en las 8 pantallas sin diseño.
6. **`especificaciones/00-principios.md` §9**: pasa de «propuesta» a «aprobada».
7. Sin cambios: `rediseno-c.css`, `GUIA-MIGRACION.md` y el resto de especificaciones, que siguen válidos.
8. Se retiró `referencia/` (maquetas del editor): ya no hacen falta.

## Orden de lectura

`decisiones.md` → `especificaciones/00-principios.md` → `GUIA-MIGRACION.md` → `indice-pantallas.md` → capturas de cada pantalla y su especificación.

## Avisos honestos

- Los textos marcados «pendiente» en capturas (funciones de «Bajo el capó», preguntas frecuentes) son marcadores: se mantienen los textos reales de la web (ver `decisiones.md`).
- Los datos mostrados son ejemplos.
- Las capturas se generaron con Poppins instalada localmente; en la app manda tu `@font-face`.
