# Pantallas sin captura: «implementar con la plantilla X»

Decisión del dueño: **conservar el contenido, textos y campos actuales de la web y aplicar los principios** (`00-principios.md`) con la plantilla indicada. No inventar contenido. Captura de la plantilla en `capturas/`.

| Ruta | Plantilla | Cómo aplicarla |
|---|---|---|
| `/admin/apps/<app>/operaciones/<id>` | `admin-usuario` (ficha) | Principal de 78 rem con la barra lateral. Una tarjeta con los datos como lista de pares etiqueta/valor (`rc-kv`), valores técnicos en `rc-mono`. Si hay tabla de partes o eventos, una segunda tarjeta con la tabla `rc-dt` (se convierte en tarjetas en móvil). Enlace «Volver» arriba. |
| `/admin/auditoria/<id>` | `admin-usuario` (ficha) | Igual: tarjeta de datos del evento y, si procede, la carga útil en `<pre>` con `rc-mono` y desplazamiento horizontal, no ruptura. |
| Formulario de reembolso | `admin-ajuste` | Tarjeta con FormGrid. Importe y motivo en una fila si caben (D1); casilla «Confirmo» antes del botón; **una sola acción primaria**. |
| `/panel/comprar/<id>` | `panel-comprar` (tarjeta de confirmación) | Una tarjeta con el resumen de la compra (paquete, importe, créditos) y una acción primaria. Sin cristal. |
| `/autorizar/<id>` | `publicas-autorizar` | `AuthCard` opaca (UI-DEC-002), acción primaria única «Autorizar» y secundaria «Cancelar». |
| `/admin/apps/secretario/predeterminados/copiar` | `admin-ajuste` + `admin-predet` | FormGrid en tarjeta para los campos y la tabla actual en `rc-dt`. |
| `/recuperar/nueva` con enlace válido | `publicas-nueva` | `AuthCard` con los dos campos de contraseña de la captura. El estado de enlace caducado lo cubre la plantilla de error de `publicas-verificar`. |
| `/verificar` y `/email/confirmar`, estado de éxito | `publicas-verificar` | `AuthCard` con `Banner` de éxito (`rc-bn ok`) y un enlace primario a `/login` o `/panel`. |

Estados (carga/vacío/error/sin permiso): regla general de `00-principios.md` §8.
