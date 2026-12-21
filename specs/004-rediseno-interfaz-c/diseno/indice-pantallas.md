# Índice de pantallas (v2)

Columnas: nombre de captura → ruta → especificación → capturas PNG → HTML estático → página del PDF.

- Capturas en `capturas/<nombre>__escritorio.png` (1440 px, claro), `__oscuro.png` (1440 px) y `__movil.png` (390 px, claro).
- HTML en `html-estaticos/<nombre>.html`: autocontenidos junto a `tokens.css`, `rediseno-c.css` y `pagina-estatica.css`, sin `<x-dc>`, `<sc-if>` ni `{{}}`. Se abren con doble clic. `pagina-estatica.css` solo pinta el fondo ambiental y **no forma parte del rediseño**. Cada HTML sigue el tema claro/oscuro de `data-theme` en `<html>`.
- Las capturas se han generado desde el CSS real del paquete y los `tokens.css` reales de la app, con Chrome y la fuente Poppins. El saldo y la tabla→tarjetas se han comprobado a 320 y 390 px sin desbordes horizontales.
- **Página del PDF:** el PDF que has recibido («3 direcciones», 120 págs.) es una exportación del lienzo de diseño. Contiene las tres direcciones del **Registro**, **Resumen** y **Perfil**; **la dirección C del resto de pantallas no está en ese PDF.** Úsalo solo como referencia de las tres direcciones, y para cada pantalla usa las capturas de esta tabla, que son definitivas en estructura y orientativas en datos. Las páginas del PDF de las que sí hay equivalente son: Registro (A, B y C), Resumen (A, B y C), Perfil (A, B y C); la dirección C es la elegida.

| Captura                   | Ruta                                                                    | Especificación                              | PDF                        |
| ------------------------- | ----------------------------------------------------------------------- | ------------------------------------------- | -------------------------- |
| `panel-resumen`           | `/panel`                                                                | `especificaciones/panel/resumen.md`         | sí, dirección C del lienzo |
| `panel-resumen-vacio`     | `/panel (sin movimientos)`                                              | `especificaciones/panel/resumen.md`         | sí, dirección C del lienzo |
| `panel-comprar`           | `/panel/comprar`                                                        | `especificaciones/panel/comprar.md`         | no incluida (ver nota)     |
| `panel-movimientos`       | `/panel/movimientos`                                                    | `especificaciones/panel/movimientos.md`     | no incluida (ver nota)     |
| `panel-movimientos-vacio` | `/panel/movimientos (vacío)`                                            | `especificaciones/panel/movimientos.md`     | no incluida (ver nota)     |
| `panel-consumo`           | `/panel/consumo`                                                        | `especificaciones/panel/consumo.md`         | no incluida (ver nota)     |
| `panel-facturas`          | `/panel/facturas`                                                       | `especificaciones/panel/facturas.md`        | no incluida (ver nota)     |
| `panel-sesiones`          | `/panel/sesiones`                                                       | `especificaciones/panel/sesiones.md`        | no incluida (ver nota)     |
| `panel-apps`              | `/panel/apps`                                                           | `especificaciones/panel/apps.md`            | no incluida (ver nota)     |
| `panel-bienvenida`        | `/panel/bienvenida`                                                     | `especificaciones/panel/bienvenida.md`      | no incluida (ver nota)     |
| `panel-perfil`            | `/panel/perfil`                                                         | `especificaciones/panel/perfil.md`          | sí, dirección C del lienzo |
| `panel-borrar`            | `/panel/perfil/borrar`                                                  | `especificaciones/panel/borrar.md`          | no incluida (ver nota)     |
| `publicas-portada`        | `/`                                                                     | `especificaciones/publicas/portada.md`      | no incluida (ver nota)     |
| `publicas-precios`        | `/precios`                                                              | `especificaciones/publicas/precios.md`      | no incluida (ver nota)     |
| `publicas-login`          | `/login`                                                                | `especificaciones/publicas/login.md`        | no incluida (ver nota)     |
| `publicas-registro`       | `/registro`                                                             | `especificaciones/publicas/registro.md`     | sí, dirección C del lienzo |
| `publicas-registro-error` | `/registro (error de contraseñas)`                                      | `especificaciones/publicas/registro.md`     | sí, dirección C del lienzo |
| `publicas-recuperar`      | `/recuperar`                                                            | `especificaciones/publicas/recuperar.md`    | no incluida (ver nota)     |
| `publicas-nueva`          | `/recuperar/nueva`                                                      | `especificaciones/publicas/nueva.md`        | no incluida (ver nota)     |
| `publicas-verificar`      | `/verificar`                                                            | `especificaciones/publicas/verificar.md`    | no incluida (ver nota)     |
| `publicas-reenviar`       | `/verificar/reenviar`                                                   | `especificaciones/publicas/reenviar.md`     | no incluida (ver nota)     |
| `publicas-direccion`      | `/email/confirmar`                                                      | `especificaciones/publicas/direccion.md`    | no incluida (ver nota)     |
| `publicas-autorizar`      | `/autorizar`                                                            | `especificaciones/publicas/autorizar.md`    | no incluida (ver nota)     |
| `publicas-legal`          | `/terminos · /privacidad · /cookies · /uso-aceptable (misma plantilla)` | `especificaciones/publicas/legal.md`        | no incluida (ver nota)     |
| `publicas-preferencias`   | `/preferencias`                                                         | `especificaciones/publicas/preferencias.md` | no incluida (ver nota)     |
| `publicas-borrada`        | `/cuenta-borrada`                                                       | `especificaciones/publicas/borrada.md`      | no incluida (ver nota)     |
| `publicas-secretario`     | `/apps/secretario`                                                      | `especificaciones/publicas/secretario.md`   | no incluida (ver nota)     |
| `admin-resumen`           | `/admin`                                                                | `especificaciones/admin/resumen.md`         | no incluida (ver nota)     |
| `admin-usuarios`          | `/admin/usuarios`                                                       | `especificaciones/admin/usuarios.md`        | no incluida (ver nota)     |
| `admin-usuario`           | `/admin/usuarios/<id>`                                                  | `especificaciones/admin/usuario.md`         | no incluida (ver nota)     |
| `admin-ajuste`            | `/admin/usuarios/<id>/ajuste`                                           | `especificaciones/admin/ajuste.md`          | no incluida (ver nota)     |
| `admin-facturacion`       | `/admin/facturacion`                                                    | `especificaciones/admin/facturacion.md`     | no incluida (ver nota)     |
| `admin-estadisticas`      | `/admin/estadisticas`                                                   | `especificaciones/admin/estadisticas.md`    | no incluida (ver nota)     |
| `admin-apps`              | `/admin/apps`                                                           | `especificaciones/admin/apps.md`            | no incluida (ver nota)     |
| `admin-app`               | `/admin/apps/<app>`                                                     | `especificaciones/admin/app.md`             | no incluida (ver nota)     |
| `admin-predet`            | `/admin/apps/<app>/predeterminados`                                     | `especificaciones/admin/predet.md`          | no incluida (ver nota)     |
| `admin-anuncios`          | `/admin/anuncios`                                                       | `especificaciones/admin/anuncios.md`        | no incluida (ver nota)     |
| `admin-legal`             | `/admin/legal`                                                          | `especificaciones/admin/legal.md`           | no incluida (ver nota)     |
| `admin-auditoria`         | `/admin/auditoria`                                                      | `especificaciones/admin/auditoria.md`       | no incluida (ver nota)     |
| `admin-economia`          | `/admin/economia`                                                       | `especificaciones/admin/economia.md`        | no incluida (ver nota)     |
| `admin-protecciones`      | `/admin/protecciones`                                                   | `especificaciones/admin/protecciones.md`    | no incluida (ver nota)     |

## Pantallas sin captura

Ver `especificaciones/plantillas-sin-captura.md`: cada una se implementa con una plantilla concreta de arriba.
