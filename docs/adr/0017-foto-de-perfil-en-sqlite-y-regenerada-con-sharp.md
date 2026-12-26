# 0017. Foto de perfil en SQLite, regenerada con `sharp`

**Estado**: Aceptado (spec 011; aprobado por el propietario el 2026-12-25) | **Fecha**: 2026-12-24

## Contexto

La cuenta admitirá una foto de perfil. Es el primer fichero de usuario que se conserva (la constitución 3.6.0 abre la excepción) y hay
que decidir dónde se guarda y cómo se sanea.

## Decisión

- Se guarda en la tabla `profile_photos` de `accounts`, como BLOB WebP de 256 px.
- El servidor **siempre regenera** la imagen con `sharp` (dependencia nueva, detrás de `adapters/image/`); el original no se conserva.

- El administrador puede borrar la fila (no crearla ni cambiarla), con motivo y entrada en `admin_audit` sin la imagen.

## Alternativas

- Ficheros en el volumen: copia de seguridad y borrado aparte, con riesgo de huérfanos.
- Almacenamiento de objetos: otro proveedor y otro encargado del tratamiento.
- `ffmpeg`, ya presente: menos adecuado para imágenes no confiables y su orientación.
- Fiarse del recorte del navegador: ni seguro ni válido sin JavaScript.

## Consecuencias

La réplica de Litestream incluye las fotos (crece poco) y las conserva hasta 30 días tras borrarlas. Se añade una biblioteca nativa a
la imagen. Si las imágenes crecieran en número o tamaño, se revisaría con otro ADR.
