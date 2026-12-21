# Comprar créditos

|                             |                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Ruta**                    | `/panel/comprar`                                                                                            |
| **Captura actual**          | `capturas/panel/panel_comprar__escritorio.png` (y `-oscuro`, `__movil`) del paquete de pantallas original   |
| **Maqueta**                 | `capturas/Panel-comprar.dc.html` (escritorio) · móvil `Panel-comprar-movil` · oscuro `Panel-comprar-oscuro` |
| **Fidelidad de la maqueta** | Completa.                                                                                                   |

## Objetivo

Elegir un paquete y comprar. Los tres paquetes se comparan a la vez; el más ventajoso destaca.

## Escritorio

- Cabecera: «Comprar créditos», descripción corta y a la derecha un chip con el saldo actual.
- Tres tarjetas de paquete en rejilla de 3 columnas, misma altura. Cada una: nombre, chip de regalo si lo hay, cifra grande de créditos, créditos por euro, «IVA incluido», botón de compra.
- El paquete de 25 € lleva borde de marca de 2 px, cinta «Más ventajoso» y es el único con botón **primario**; los otros dos secundarios.
- Tarjeta de apoyo «Incluido en todos los paquetes» con cuatro puntos.

## Móvil (390 px)

Las tarjetas se apilan en una columna. La cinta sigue sobre el borde superior de su tarjeta. Los botones son de ancho completo.

## Contenido

- Pack 5 € → 5.000 créditos, 1.000 por euro.
- Pack 10 € → 10.500 créditos, «+5 % de regalo», 1.050 por euro.
- Pack 25 € → 27.500 créditos, «+10 % de regalo», «Más ventajoso», 1.100 por euro.
- Incluido: un solo saldo para todas tus apps; precio final con IVA incluido; factura simplificada o completa; saldo y movimientos siempre a la vista.
- Los importes y bonificaciones salen de los paquetes actuales (Economía → Paquetes de crédito); **no se escriben a mano**.

## Componentes

`PageHeader`, `Chip`, `PackCard`, `IncludedList`, `Button`.

## Estados

- Paquete no a la venta: la tarjeta no se muestra.
- Error de pago: `Banner` de error encima de las tarjetas.
- Vacío, error y éxito según principios §8. Sin permiso: redirección a `/login` con aviso (comportamiento actual, no cambia).

## Cambios respecto a hoy

- Antes los paquetes se listaban; ahora se comparan en paralelo y uno destaca.
- Cada botón indica el precio («Comprar por 25 €»).

## Pendiente o no observado

El botón de compra enlaza con el flujo actual `/panel/comprar/<id>`, que **no tiene captura**: se mantiene como está.
