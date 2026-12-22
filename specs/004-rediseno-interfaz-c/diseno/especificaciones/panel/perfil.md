# Perfil («Tu perfil»)

|                             |                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/perfil`                                                                                          |
| **Captura actual**          | `capturas/panel/panel_perfil__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original |
| **Maqueta**                 | `capturas/Perfil-C.dc.html` (escritorio) · móvil `Perfil-C-movil`                                        |
| **Fidelidad de la maqueta** | Completa para la dirección C.                                                                            |

## Objetivo

Editar datos de contacto y facturación, cambiar contraseña, descargar datos y borrar la cuenta.

## Escritorio

- Pestañas del panel con «Perfil» activa.
- Fila de atajos (chips de ancla): Email, Facturación, Aviso de saldo, Contraseña, Mis datos, Borrar cuenta.
- Dos columnas que envuelven (`flex:1 1 22rem`). **Email:** nuevo email (6 col.) + contraseña actual con «Mostrar» (6). **Datos de facturación:** Tipo (6), NIF (6), Nombre (12), Dirección (12), Ciudad (6), Código postal (3), País (3). **Aviso de saldo bajo:** campo corto + botón. **Cambiar contraseña:** actual (12), nueva (6), repetir (6). **Descargar mis datos.** **Borrar mi cuenta** con borde de peligro.
- Cada tarjeta tiene su propio botón de guardado; el primario es el de la sección que se edita.

## Móvil (390 px)

Una columna; los campos de 3 columnas pasan a media fila; los atajos se desplazan en horizontal.

## Contenido

- Campos y textos actuales. **Ojo:** la maqueta incluye «Repetir» en «Cambiar contraseña». El dueño pidió confirmación de contraseña solo en el registro; si la web actual no la tiene aquí, es una propuesta que requiere su OK antes de añadirla.

## Componentes

`FormGrid`, `TextField`, `Select`, `Button`, `Banner`.

## Estados

- Error por campo y resumen; éxito con `Banner` tras guardar.
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Campos con el ancho que necesita su dato (ver principios §3).
- Una página sin scroll infinito de campos de ancho completo.

## Pendiente o no observado

Mensajes de éxito/error de cada guardado: usar los actuales.
