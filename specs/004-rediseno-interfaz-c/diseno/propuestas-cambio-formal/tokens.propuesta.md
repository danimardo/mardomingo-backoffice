# Propuesta de cambios a `tokens.css`

**Estado: PENDIENTE DE APROBACIÓN.** Todo el CSS del paquete usa tokens que ya existen (comprobado uno a uno contra el `tokens.css` entregado). Hay dos valores que hoy se expresan con `color-mix` sobre un token porque no hay token propio. Si se aprueba, se sustituyen por los tokens nuevos.

| Token propuesto      | Uso                                                                            | Expresión equivalente hoy                                         | Tema claro | Tema oscuro |
| -------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------- | ----------- |
| `--surface-selected` | Fondo de opción seleccionada, enlace activo de la barra lateral, chip de atajo | `color-mix(in srgb, var(--interactive-primary) 10%, transparent)` | igual      | igual       |
| `--border-warning`   | Borde de los avisos (`Banner` por defecto)                                     | `color-mix(in srgb, var(--status-warning) 40%, transparent)`      | igual      | igual       |

**Motivo:** que `lint:tokens` y el equipo vean la intención con nombre.

**Si se rechaza:** se queda la expresión `color-mix`, que ya funciona en los dos temas y respeta `prefers-contrast` solo si el token base lo hace.

## Tokens que NO se proponen

Ninguno de color, sombra, radio ni tipografía. Los radios del CSS del paquete ya usan la escala `--radius-*` existente. Difieren hasta 4 px de las maquetas (por ejemplo, 10 px → `--radius-md` de 8 px); es intencionado para no crear valores fuera de la escala.
