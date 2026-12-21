# Guía de migración al rediseño (dirección C)

Una sola entrega, en un orden que evita retrabajo. No hace falta parar entre pasos, pero cada paso termina con su comprobación.

## 0. Antes de empezar

1. Lee `README.md`, `especificaciones/00-principios.md` y `01-componentes.md`.
2. Abre `rediseno-c.css` y `capturas/` (maquetas). Si hay PDF en `capturas/`, es la vista completa del diseño.
3. Trabaja en una rama. Comprueba que la base pasa **todas** las puertas (`pnpm verify:batch`, `lint:tokens`, `verify:catalog`) antes de cambiar nada, para saber qué falla por tu cambio y qué ya fallaba.
4. **No edites** `docs/ui/arquitectura-visual.md`, `design-catalog-ACTIVOS.md` ni `tokens.css` sin aprobación del propietario. Las propuestas están en `propuestas-cambio-formal/`. Si necesitas un token que no existe, usa la expresión alternativa indicada y anótalo.

## 1. Base: tokens y estilos compartidos

- Decide dónde viven los estilos. El CSS del paquete es **referencia de valores**: porta cada bloque al `<style>` del componente correspondiente (preferido, coherente con el proyecto) o, si prefieres, impórtalo como hoja compartida en `src/lib/design-system/`. En ambos casos pasa `lint:tokens`: el CSS del paquete no contiene colores literales.
- Los espaciados del CSS (px y rem) son valores de referencia: usa la escala `--space-*` más cercana si el proyecto la aplica en sus componentes. Los radios ya usan `--radius-*`.
- Comprueba que todo token usado existe (el paquete se verificó contra el `tokens.css` entregado el 2026-12-21).
- Mantén `--font-ui` (Poppins local).

## 2. Componentes existentes (ajustar)

Orden recomendado, porque los demás dependen de ellos: `Button` → `TextField`/`Select` → `Checkbox` (la casilla con color de marca es un defecto reportado) → `Banner` → `OptionGroup` → `EmptyState` → `DataTable` (con filas-tarjeta en móvil) → `PanelNav`.
Tabla detallada en `especificaciones/01-componentes.md` §A. Mantén las APIs públicas: solo cambia el aspecto, salvo donde el componente nuevo lo exija.

## 3. Componentes nuevos o promovidos

`FormGrid` → `PageHeader` → `FilterBar` (promover) → `Chip` (promover) → `StatCard` (promover) → `BalanceHero` → `PackCard` (promover `ProductCard`) → `StepList` → `IncludedList` → `SettingRow` → `LandingHero`, `FeatureGrid`, `Faq` (promover `Accordion`) → `LegalDocument` → `AdminSidebar` (promover `Sidebar`).

Para cada componente del catálogo: copia a `src/lib/components/ui/` o `layout/`, adapta (sin Tauri, form actions, GET para filtros, sin JS, solo tokens, `Icon`, Paraglide, `resolve()`), añade `@promovido-de` en las primeras 20 líneas, testea. **No añadas la fila a `design-catalog-ACTIVOS.md`**: déjala en `propuestas-cambio-formal/componentes-activos.propuesta.md` hasta que el propietario la apruebe (si `verify:catalog` falla por esto, avísalo en el informe final en lugar de editar el contrato).

## 4. Pantallas, en este orden

1. **Cuenta (acceso):** login, registro (con confirmación de contraseña), recuperar, nueva contraseña, verificar, reenviar, confirmar email, autorizar. Son las más simples y prueban `AuthCard`, `TextField`, `Checkbox`, `Banner`.
2. **Panel:** resumen, comprar, movimientos, consumo, facturas, sesiones, apps, bienvenida, perfil, borrar cuenta.
3. **Públicas restantes:** portada, precios, ficha de app, legales, preferencias, cuenta borrada.
4. **Administración:** layout con `AdminSidebar`, luego resumen, usuarios (lista, detalle, ajuste), facturación, estadísticas, apps (lista, ficha, predeterminados), anuncios, legal, auditoría, economía, protecciones.

Cada pantalla tiene su especificación en `especificaciones/`. Léela completa antes de tocarla.

## 5. La barra lateral de administración y el contrato

El contrato actual (`arquitectura-visual.md` §2 y §6) describe la navegación de administración con `PanelNav` y dice expresamente que no hay `Sidebar`. El dueño quiere la barra lateral **en la misma entrega**. Por tanto:

- Impleméntala.
- Deja redactado el cambio de contrato en `propuestas-cambio-formal/arquitectura-visual.propuesta.md` y **no lo apliques** a `arquitectura-visual.md`; el dueño lo aprobará.
- Mantén la navegación por `PanelNav` fácil de restaurar (una sola constante o rama en el layout de administración) por si el dueño rechaza la propuesta.
- Lo mismo vale para los anchos de D3 y D5.

## 6. Textos

- Todo texto nuevo va a Paraglide. Textos nuevos que esta guía crea: etiqueta «Repite la contraseña» y su error, «Más ventajoso», «Comprar por {precio}», ayudas de las opciones de apariencia, nombres de los grupos de la barra lateral (Operación, Plataforma, Control), «Cambiar» en las filas plegables.
- Los demás textos son los actuales. Si una especificación dice «pendiente», **no cambies el contenido**.

## 7. Comprobación final

Marca cada punto antes de entregar:

- [ ] `pnpm verify:batch`, `lint:tokens`, `verify:catalog` y `svelte-check` pasan (o se informa de cada fallo y su causa).
- [ ] Ningún color literal ni clase de paleta de Tailwind en lo nuevo.
- [ ] Cada pantalla se ve bien a **390 px**, **768 px** y **1440 px**, en claro y en oscuro.
- [ ] Zoom del navegador al 200 %: nada se corta ni se solapa.
- [ ] Sin JavaScript: se puede iniciar sesión, filtrar, comprar, cambiar un parámetro de Economía y plegar/desplegar una fila (salvo el captcha).
- [ ] Teclado: orden de tabulación lógico, foco visible, `<details>` operables, casillas marcables con espacio.
- [ ] Contraste AA en texto y controles, también en oscuro. Verificar `prefers-contrast: more` y `forced-colors`.
- [ ] `prefers-reduced-transparency`: el cristal pasa a sólido y nada queda ilegible.
- [ ] Saldo y «0,00 €» no se parten a 320 px.
- [ ] Casillas con color de marca en claro y oscuro.
- [ ] Tablas: en móvil cada celda muestra su etiqueta.
- [ ] Estados vacío, error y éxito comprobados en las pantallas que los tienen.
- [ ] Lo marcado «pendiente» en las especificaciones sigue mostrando el contenido actual.
- [ ] Informe final al dueño con: qué se hizo, qué no, y qué decisiones pendientes de aprobación quedan (D1–D5).

## 8. Si algo no encaja

Si una maqueta contradice el contrato, un token o una captura, **manda el contrato** y se anota en el informe final. Si una especificación contradice la maqueta, manda la especificación escrita. No inventes contenido para rellenar huecos.
