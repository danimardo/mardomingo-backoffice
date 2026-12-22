# Resumen del panel («Tu cuenta»)

|                             |                                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel`                                                                                                                                                                        |
| **Captura actual**          | `capturas/panel/panel__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original                                                                               |
| **Maqueta**                 | `capturas/Resumen-C.dc.html` (escritorio) · móvil `Resumen-C-movil` · oscuro `Resumen-A-oscuro` y vacío `Resumen-A-vacio` (estos dos están hechos con la dirección A; ver nota) |
| **Fidelidad de la maqueta** | Completa para la dirección C. Los datos son de ejemplo.                                                                                                                         |

## Objetivo

Que la persona vea de un vistazo cuánto saldo tiene y pueda comprar más. Es la pantalla con una sola acción primaria: «Comprar créditos».

## Escritorio

- Barra de pestañas (`PanelNav`) con: Resumen, Comprar créditos, Movimientos, Consumo, Sesiones, Mis apps, Facturas, Perfil.
- Cabecera de página: «Tu cuenta», el email debajo y «Cerrar sesión» (ghost) a la derecha.
- Fila de dos zonas que envuelve: a la izquierda `BalanceHero` (cristal) con «Saldo disponible» y la cifra grande, «créditos · equivale a 11,80 €», dos cifras (Saldo total, Reservado en curso) y los botones «Comprar créditos» (primario) y «Ver consumo» (secundario). A la derecha, un `Banner` de documentos pendientes y una tarjeta de apoyo (`rc-t`) con las casillas de aceptación y «Aceptar documentos».
- Debajo, tarjeta «Últimos movimientos» con enlace «Ver todos».
- Pie con «¿Necesitas ayuda? Escribe a soporte@mardomingo.com».

## Móvil (390 px)

Todo en una columna: saldo primero, luego avisos y documentos, luego movimientos. La cifra grande baja a 2,125 rem y **no se parte**. Las pestañas se desplazan en horizontal.

## Contenido

- «Saldo disponible» es el dato principal; «Saldo total» y «Reservado en curso» son secundarios.
- El equivalente en euros sale del cálculo actual (no se cambia la regla de conversión).
- El aviso de documentos pendientes **solo aparece si hay documentos pendientes** (UI-REG-005). Texto actual conservado.
- Movimientos de ejemplo en la maqueta (compra +1.000, dictado −42…): son datos de muestra, no copiar.

## Componentes

`PanelNav`, `PageHeader`, `BalanceHero`, `Banner`, `Checkbox`, `Button`, `DataTable` (filas-tarjeta en móvil), `EmptyState`.

## Estados

- Vacío (sin créditos ni movimientos): cifras a 0, «0,00 €» y `EmptyState` en movimientos con «Todavía no tienes movimientos» + «Comprar créditos». Sale en la maqueta `Resumen-A-vacio`.
- Documentos pendientes: bloquea el uso de apps con créditos hasta aceptarlos (comportamiento actual).
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- El saldo deja de ser un número más y pasa a ser la pieza principal (antes: lista de datos).
- «0,00 €» ya no se rompe en móvil.
- Documentos pendientes pasan a la columna lateral en escritorio en lugar de empujar el saldo hacia abajo.

## Pendiente o no observado

Nota sobre maquetas: las variantes móvil/oscuro/vacío del lienzo se hicieron con la dirección A en algunos tableros. La **estructura que manda es la de `Resumen-C.dc.html`**; claro/oscuro salen de los tokens.
