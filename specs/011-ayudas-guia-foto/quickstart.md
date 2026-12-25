# Guía de validación (spec 011)

Requisitos: `pnpm install`; comandos encadenados, nunca a la vez (`CLAUDE.md`). Cierre de cada lote: `pnpm verify:batch` y el test de
arquitectura. Al cierre de la funcionalidad: `pnpm validate` y `pnpm test:e2e:cross-browser`.

| Escenario                     | Cómo                                                                                | Esperado                                                                                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Campo sin ayuda               | Quitar `help` a un campo y ejecutar el test de arquitectura                         | Falla y nombra el fichero                                                                                                                         |
| Ayuda sin JavaScript          | E2E con `javaScriptEnabled: false` en acceso, perfil y economía                     | Abre, cierra con Escape y al pulsar fuera; el formulario conserva lo escrito                                                                      |
| 320 px                        | Abrir la ayuda más larga                                                            | Sin desplazamiento horizontal                                                                                                                     |
| Textos de usuario             | `pnpm lint` (verificación de mensajes) y test de palabras prohibidas sobre `help_*` | Sin faltas en los idiomas activos; sin márgenes, costes ni proveedores                                                                            |
| Primeros pasos                | Cuenta nueva → login de app → operación falsa → compra simulada                     | Cambia un paso cada vez; al cuarto desaparece                                                                                                     |
| Cerrar tarjeta                | Sin JavaScript                                                                      | No vuelve en otro navegador                                                                                                                       |
| Foto                          | Subir JPEG con EXIF de ubicación y orientación 6                                    | Guardada derecha, 256 px, sin EXIF                                                                                                                |
| Entrada hostil                | SVG renombrado, 41 Mpx, 9 MB, fichero truncado                                      | Rechazo con motivo; foto anterior intacta                                                                                                         |
| Retirada por el administrador | Quitar la foto desde la ficha, sin JavaScript, sin motivo y con él                  | Sin motivo no cambia; con él, iniciales, entrada de auditoría sin imagen y aviso en el perfil (sin motivo ni correo) que desaparece al subir otra |
| Acceso ajeno                  | Pedir las dos rutas de imagen sin sesión y con otra cuenta                          | 404, 403 o redirección; nunca la imagen                                                                                                           |
| Derechos                      | Exportar y borrar la cuenta                                                         | Sale en el JSON; la tabla queda sin fila                                                                                                          |
| Imagen Docker                 | `docker build`                                                                      | `sharp` carga en `node:24.21.0-trixie-slim`                                                                                                       |

Antes de desplegar el lote 6: publicar la política de privacidad y comprobar que Nginx Proxy Manager admite cuerpos de 10 MB (no
verificado). Las capturas visuales que cambien se regeneran solo en el contenedor de Playwright.
