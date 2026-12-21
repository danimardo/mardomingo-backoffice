# Arquitectura visual de Cuenta Mardomingo

Contrato global de interfaz (UX.md §33.2; UXEF 1.0.0, copia en `docs/ui/uxef/`). Se ha construido por **ingeniería
inversa** del código del 2026-12-19 (§33.11): lo **observado** se leyó en los layouts y componentes; lo **inferido** se
marca así; lo **propuesto** queda fuera del contrato hasta que lo apruebe el propietario.

**Estado: APROBADO por el propietario el 2026-12-19.** Es vinculante (constitución, principio XIII).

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

| ID         | Región                | Dónde vive                                                    | Responsabilidad                                            |
| ---------- | --------------------- | ------------------------------------------------------------- | ---------------------------------------------------------- |
| UI-REG-001 | Salto al contenido    | `SkipLink` en el layout raíz                                  | Acceso por teclado al contenido principal                  |
| UI-REG-002 | Fondo ambiental       | `AppBackground` en el layout raíz                             | Decoración; sin información ni acciones                    |
| UI-REG-003 | Cabecera              | `SiteHeader` en el layout raíz                                | Marca, Precios, acceso o menú de cuenta                    |
| UI-REG-004 | Navegación de sección | `PanelNav` en `panel/+layout.svelte` y `admin/+layout.svelte` | Moverse entre las secciones del panel o de administración  |
| UI-REG-005 | Avisos de sección     | Layouts de panel y administración                             | Avisos globales de la sección (pendientes, freno, alertas) |
| UI-REG-006 | Principal             | `<main id="contenido">` del layout raíz                       | Contenido de la página activa                              |
| UI-REG-007 | Pie                   | `SiteFooter` en el layout raíz                                | Documentos legales, soporte y selector de tema             |

Anchura del principal: `min(100%, 60rem)`. En móvil la cabecera ocupa dos filas y el principal baja debajo de ella.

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
  y estadísticas.

## 4. Reglas de composición

1. **Formularios en una sola columna**, agrupados por propósito, con la etiqueta visible y la ayuda junto al campo
   (UXEF FORMS). Los formularios y los datos de administración van sobre **superficie opaca** (Historias 16.3).
2. **Cristal con función**: cabecera, pie, menús y superposiciones; la tarjeta de saldo y el bloque de la portada. Nunca
   anidado ni bajo tablas, formularios, textos legales o datos (UXEF VIS-003, UX.md LG-02 y LG-03).
3. **Una acción primaria por pantalla**, con el botón primario del sistema de diseño.
4. **Estados**: toda página con datos define carga, vacío, error, sin permiso y éxito (UXEF INT-004).
5. **Sin JavaScript**: la navegación, los formularios y los filtros (formulario GET) funcionan sin él.

## 5. Comportamientos y estados comunes

- Página de error global: `src/routes/+error.svelte`, con código de referencia (`X-Request-Id`).
- Aviso de documentos legales pendientes en el panel (UI-REG-005).
- Con la sesión caducada se vuelve a `/login` con aviso y retorno a la página pedida.
- Efectos: solo las preferencias del dispositivo (`prefers-reduced-motion`, `prefers-reduced-transparency`,
  `prefers-contrast`, `forced-colors`); ver UI-DEC-001.

## 6. Lo no observado o inferido

- **Inferido:** que el administrador navega siempre por `PanelNav` (no hay `Sidebar`, ver `tasks.md`).
- **No observado:** diálogos y _toasts_ (no existen aún); el contenido exacto de cada pantalla de administración.
- **Fuera de este contrato:** el diseño interno de cada pantalla, que irá en su `ui-spec.md` cuando se toque.

## 7. Cómo se cambia

Cambiar una región, su contenido admitido o la navegación exige actualizar este contrato (Markdown y YAML) y la
aprobación del propietario. Las mejoras detectadas sin aprobar van a `docs/ui/deuda.md`.
