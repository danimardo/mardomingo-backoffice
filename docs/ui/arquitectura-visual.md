# Arquitectura visual de Cuenta Mardomingo

Contrato global de interfaz (UX.md §33.2; UXEF 1.0.0, copia en `docs/ui/uxef/`). Se ha construido por **ingeniería
inversa** del código del 2026-12-19 (§33.11): lo **observado** se leyó en los layouts y componentes; lo **inferido** se
marca así; lo **propuesto** queda fuera del contrato hasta que lo apruebe el propietario.

**Estado: APROBADO por el propietario el 2026-12-19.** Es vinculante (constitución, principio XIII).

**Enmendado el 2026-12-21 con la aprobación del propietario** (rediseño «dirección C», decisiones D1–D5; ver
`specs/004-rediseno-interfaz-c/diseno/decisiones.md`): navegación de administración en barra lateral (§2, §3, §6), anchos
del principal (§2), formularios con campos cortos en la misma fila (§4.1), tablas en móvil (§4.6), filas plegables (§4.7),
y la tarjeta de saldo como bloque principal del resumen (§4.8).

Fuentes de verdad por encima de este documento: la constitución (principio XIII), `Historias.md` 16 y el ADR 0009. El
sistema de diseño (tokens y componentes) es `src/lib/design-system/` y `src/lib/components/{ui,layout}/`.

## 1. Perfil de la aplicación

| Aspecto      | Valor                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Plataforma   | Web con SvelteKit 2 y Svelte 5, renderizado en servidor; nada crítico depende de JavaScript (salvo el captcha) |
| Personas     | Visitante, usuario con cuenta, administrador (un único administrador por base)                                 |
| Uso          | Ocasional (visitante y usuario) y repetitivo en administración                                                 |
| Dispositivos | Móvil desde 320 px, escritorio hasta pantallas amplias; zoom hasta el 200 %                                    |
| Temas        | Claro y oscuro con selector Sistema / Claro / Oscuro; sin ajuste propio de efectos (UI-DEC-001)                |
| Guardado     | Formularios con envío explícito (form actions); sin guardado automático                                        |

## 2. Regiones (observado)

Todas las páginas de la web comparten el layout raíz `src/routes/+layout.svelte`: salto al contenido, fondo ambiental,
cabecera, `main` y pie. Las regiones de sección se añaden en los layouts de grupo.

| ID         | Región                | Dónde vive                                                                     | Responsabilidad                                                                                                              |
| ---------- | --------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| UI-REG-001 | Salto al contenido    | `SkipLink` en el layout raíz                                                   | Acceso por teclado al contenido principal                                                                                    |
| UI-REG-002 | Fondo ambiental       | `AppBackground` en el layout raíz                                              | Decoración; sin información ni acciones                                                                                      |
| UI-REG-003 | Cabecera              | `SiteHeader` en el layout raíz                                                 | Marca, Precios, acceso o menú de cuenta                                                                                      |
| UI-REG-004 | Navegación de sección | `PanelNav` en `panel/+layout.svelte`; `AdminSidebar` en `admin/+layout.svelte` | Moverse entre las secciones del panel (pestañas) o de administración (barra lateral; en móvil, barra horizontal desplazable) |
| UI-REG-005 | Avisos de sección     | Layouts de panel y administración                                              | Avisos globales de la sección (pendientes, freno, alertas)                                                                   |
| UI-REG-006 | Principal             | `<main id="contenido">` del layout raíz                                        | Contenido de la página activa                                                                                                |
| UI-REG-007 | Pie                   | `SiteFooter` en el layout raíz                                                 | Documentos legales, soporte y selector de tema                                                                               |

Anchura del principal: `min(100%, 60rem)` en el panel y en la cuenta (acceso). Excepciones aprobadas: administración
`min(100%, 78rem)` (la barra lateral de 14,5 rem no estrecha el contenido), portada `min(100%, 62rem)` y fichas públicas
y Precios `min(100%, 56rem)`. En móvil la cabecera ocupa dos filas y el principal baja debajo de ella.

La navegación de administración se elige con una sola constante (`ADMIN_NAV_STYLE`: `sidebar` o `tabs`) en el layout de
administración, de modo que volver a `PanelNav` no exige tocar las pantallas.

## 3. Módulos y navegación (observado)

```mermaid
flowchart LR
  Publico[Público<br/>/ · /precios · /apps/slug · legales]
  Cuenta[Cuenta<br/>/login · /registro · /recuperar · /verificar · /autorizar]
  Panel[Panel de usuario<br/>/panel/*]
  Admin[Administración<br/>/admin/*]
  Publico --> Cuenta
  Cuenta --> Panel
  Panel --> Admin
```

- **Público**: portada, precios, ficha de app, términos, privacidad, cookies, uso aceptable y preferencias.
- **Cuenta** (UI-SCR-010…): entrar, registrarse, recuperar, nueva contraseña, verificar, reenviar, confirmar email,
  autorizar el acceso de una app de escritorio (`/autorizar`, `/autorizar/[id]`; spec 003) y salir. Todas usan la tarjeta opaca `AuthCard` (UI-DEC-002).
- **Panel**: Inicio, Comprar, Movimientos, Consumo, Sesiones, Apps, Facturas, y Perfil, Bienvenida.
- **Administración** (solo rol `admin`): usuarios, apps, economía, facturación, protecciones, anuncios, legal, auditoría
  y estadísticas, agrupadas en la barra lateral en tres grupos: Operación (Resumen, Usuarios, Facturación,
  Estadísticas), Plataforma (Apps, Anuncios, Legal) y Control (Economía, Protecciones, Auditoría).

## 4. Reglas de composición

1. **Formularios agrupados por propósito**, con la etiqueta visible encima y la ayuda y el error junto al campo (UXEF
   FORMS). Los campos cuyo contenido es corto (fecha, importe, cantidad, código postal, país, versión, créditos) pueden
   compartir fila con otros, con el ancho de la tabla de anchos de campo (rejilla de 12 columnas: 2–3 columnas los datos
   cortos, 4–6 los de longitud media y 12 los de longitud abierta); el resto sigue en una columna. Los campos nunca se
   estiran más de lo que su contenido necesita. Es una desviación aprobada de «una columna por defecto» de UXEF FORMS.
   En pantallas estrechas (≤ 43,75 rem) todos los campos van en **una sola columna** (decisión del propietario,
   2026-12-26): a media anchura las etiquetas se partían con guiones.
   Los formularios y los datos de administración van sobre **superficie opaca** (Historias 16.3).
2. **Cristal con función**: cabecera, pie, menús y superposiciones; la tarjeta de saldo (`BalanceHero`) y el bloque de la
   portada (`LandingHero`). Nunca anidado ni bajo tablas, formularios, textos legales o datos (UXEF VIS-003, UX.md LG-02
   y LG-03). La barra lateral de administración y las tablas son **opacas**. Un botón secundario dentro de una tarjeta o de
   otra superficie **no desenfoca** (2026-12-26): sería cristal anidado y encarece cada repintado.
3. **Una acción primaria por pantalla**, con el botón primario del sistema de diseño.
4. **Estados**: toda página con datos define carga, vacío, error, sin permiso y éxito (UXEF INT-004).
5. **Sin JavaScript**: la navegación, los formularios y los filtros (formulario GET) funcionan sin él.
6. **Tablas en móvil**: las tablas de datos se presentan como filas-tarjeta con etiqueta y valor; el marcado sigue
   siendo una tabla.
7. **Filas plegables**: los conjuntos de parámetros repetidos con el mismo formulario (Economía, Protecciones) se
   presentan como filas plegables con `<details>`, de modo que funcionan sin JavaScript. Cada fila conserva su
   formulario independiente.
8. **Saldo protagonista**: el resumen del panel tiene un único bloque principal (`BalanceHero`) y, en escritorio, una
   columna lateral de avisos y documentos pendientes. Saldo, importes y créditos no se parten en varias líneas.
9. **Ayuda «?»** (spec 011, aprobada el 2026-12-25): todo campo y toda tarjeta del panel de usuario llevan su botón de
   ayuda (junto a la etiqueta; en las tarjetas, a la derecha de la fila del título y centrado con él, o en la primera
   fila del contenido si no tienen título). Abre una capa nativa (`popover`), opaca, que en
   pantallas estrechas es una hoja inferior. Cuando una tabla se ve como filas-tarjeta, la ayuda de cada
   columna sin orden va junto a su etiqueta en la primera tarjeta, nunca en una fila propia. Funciona sin JavaScript y nunca es el único sitio donde está un dato
   necesario para completar la acción.
10. **Primeros pasos** (spec 011): el resumen del panel puede mostrar, bajo el saldo, una tarjeta con cuatro pasos y su
    estado escrito. Desaparece al completarlos o al cerrarla.

## 5. Comportamientos y estados comunes

- Página de error global: `src/routes/+error.svelte`, con código de referencia (`X-Request-Id`).
- Aviso de documentos legales pendientes en el panel (UI-REG-005).
- Con la sesión caducada se vuelve a `/login` con aviso y retorno a la página pedida.
- Efectos: solo las preferencias del dispositivo (`prefers-reduced-motion`, `prefers-reduced-transparency`,
  `prefers-contrast`, `forced-colors`); ver UI-DEC-001.

## 6. Lo no observado o inferido

- **Observado tras la enmienda del 2026-12-21:** el administrador navega por la barra lateral `AdminSidebar` (antes,
  por `PanelNav`, sin `Sidebar`); el panel de usuario sigue con `PanelNav`.
- **No observado:** diálogos y _toasts_ (no existen aún); el contenido exacto de cada pantalla de administración.
- **Fuera de este contrato:** el diseño interno de cada pantalla, que irá en su `ui-spec.md` cuando se toque.

## 7. Cómo se cambia

Cambiar una región, su contenido admitido o la navegación exige actualizar este contrato (Markdown y YAML) y la
aprobación del propietario. Las mejoras detectadas sin aprobar van a `docs/ui/deuda.md`.
