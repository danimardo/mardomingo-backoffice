# Plan de implementación: ayudas por campo, primeros pasos y foto de perfil

**Rama**: `011-ayudas-guia-foto` | **Fecha**: 2026-12-24 | **Spec**: [spec.md](./spec.md) | **Requisitos**: BE-FR-127 a 131

## Resumen

Un botón «?» nativo por campo y por tarjeta, con una prueba que impide olvidarlo; una tarjeta de primeros pasos calculada con datos que
ya existen; y una foto de perfil regenerada en el servidor y guardada en SQLite. **Seis lotes integrables**; las tres partes son
independientes. **Se implementa después de la spec 007** (rama `007-idiomas-web`): antes de empezar, `main` al día y releer sus
contratos.

## Contexto técnico

**Lenguaje**: TypeScript, SvelteKit 2 + Svelte 5, Node 24.21.0.
**Dependencias**: nueva, `sharp` 0.35.6 (producción). Ninguna más.
**Almacenamiento**: SQLite; dos migraciones aditivas ([data-model.md](./data-model.md)).
**Pruebas**: Vitest y Playwright contra el build. TDD en el saneado, la autorización de la foto, el borrado y el estado de los pasos.
**Plataforma**: un contenedor en la UE.
**Rendimiento**: la ayuda añade marcado, sin JavaScript. Se mide el HTML y el JS de Economía y del perfil antes y después; la foto se
procesa en la petición (acotada por tamaño y píxeles; medir memoria con el máximo de píxeles (24 Mpx)).
**Restricciones**: sin JavaScript todo funciona; 320 px; CSP sin cambios; la API no cambia.
**Escala**: unas 240 apariciones de campo en 30 ficheros (recuento sobre `main`), unas 60 claves de configuración y unas 20 tarjetas.

## Constitution Check (constitución 3.6.0, enmendada por esta rama; pendiente de aprobación del propietario)

| Principio          | Cumplimiento                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| I. Dinero          | Solo lectura del ledger y de los pagos. Nada escribe saldo.                                                             |
| II. Privacidad     | Excepción expresa para la foto (3.6.0); sin metadatos ni original; exportación y borrado; sin seguimiento de descargas. |
| III. Seguridad     | Autorización en cada ruta de imagen; firma de bytes antes de decodificar; límites; `nosniff`; tasa por cuenta.          |
| IV. Modular        | Sin funcionalidad ni aristas nuevas; ver Architecture Check.                                                            |
| V. Test-first      | Dominio al 100 %; cada `CA` con test; integración con SQLite y `sharp` reales.                                          |
| VI. API            | Sin cambios.                                                                                                            |
| VII. Multi-app     | Los pasos sirven para cualquier app; sin casos por `slug`.                                                              |
| VIII. Configurable | No hay parámetros de negocio nuevos: los límites de la foto son técnicos y fijos (justificado en Complexity Tracking).  |
| IX. Accesibilidad  | Objetivo de 44 px, teclado, sin JavaScript, textos en Paraglide, AA en ambos temas.                                     |
| X. Simplicidad     | Una dependencia justificada (R5); sin servicios nuevos.                                                                 |
| XI. Logs           | Cuatro eventos con `userId` y motivo; nunca imagen ni nombre de fichero.                                                |
| XII. Validación    | Fichero y recorte con Zod; firma y dimensiones en el adaptador.                                                         |
| XIII. Diseño       | Componentes en `ui/`, tokens, superficie opaca. Contrato visual: ver abajo.                                             |

**Contrato visual** (`docs/ui/arquitectura-visual.md` y `.yaml`): la tarjeta de primeros pasos en el resumen (bajo el saldo, que sigue
siendo el bloque principal), la foto o iniciales en el menú de cuenta y el «?» de las tarjetas añaden contenido a regiones aprobadas.
Las tareas actualizan ambos ficheros y **requieren la aprobación del propietario antes de integrar**.

## Architecture Check

- [x] Ficheros en su sitio: `ui/FieldHelp.svelte`, `ui/Avatar.svelte`, `$lib/help/`, `adapters/image/{image-processor,sharp,fake}.ts`,
      `accounts/{photo,onboarding}.ts`, `accounts/domain/{initials,onboarding,crop}.ts`, `$lib/schemas/accounts/photo.ts`,
      `components/accounts/{PhotoCropper,OnboardingCard}.svelte`.
- [x] `$lib/help/` es presentación pura: solo importa mensajes, `$lib/shared` y `$lib/format`; las rutas y componentes lo usan.
      `ui/` recibe el dato y no lo importa. Se añade a `ARCHITECTURE.md`.
- [x] Aristas nuevas entre funcionalidades: **ninguna** (`accounts` ya depende de `audit`; la retirada por el administrador se
      borra y audita en la misma transacción). `/panel` compone `accounts`, `credits` y `payments` (se añade una lectura
      pública a `credits` y otra a `payments`); `privacy` usa `accounts`, que ya usa.
- [x] Tabla y columna nuevas con dueña `accounts`.
- [x] Sin `await` dentro de transacciones: la imagen se procesa antes de escribir.
- [x] Reutiliza `FileField`, `Card`, el helper de formularios y el patrón de `*.cache.ts` para la tasa.
- [x] Abstracciones justificadas: `ImageProcessor` (sustituible en tests y aísla la biblioteca).
- [x] Sin tareas programadas nuevas.
- [x] Seguridad: ver principio III. Impacto: exportación, borrado, `.dockerignore`/imagen, ADR 0017.

## Lotes

| Lote | Contenido                                                                         | Tamaño            | Migración                                           | Qué se ve                        |
| ---- | --------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------- | -------------------------------- |
| 1    | `FieldHelp`, prueba con lista de pendientes, apps y operaciones                   | Grande            | —                                                   | Ayudas en Apps                   |
| 2    | Resto de administración y parámetros de configuración                             | Grande            | —                                                   | Ayudas en toda la administración |
| 3    | Campos de usuario final y sus traducciones; lista de pendientes vacía             | Mediano           | —                                                   | Ayudas en toda la web            |
| 4    | «?» de las tarjetas del panel y de cifras o columnas                              | Pequeño           | —                                                   | Ayudas de tarjetas               |
| 5    | Primeros pasos                                                                    | Pequeño a mediano | `user.onboarding_dismissed_at`                      | Tarjeta                          |
| 6    | Foto de perfil y su retirada por el administrador (requiere privacidad publicada) | Mediano a grande  | `profile_photos` y `user.photo_removed_by_admin_at` | Foto                             |

Los lotes 5 y 6 no dependen de 1 a 4; si van después del lote 1, sus campos y tarjetas nacen con ayuda (lo exige la prueba); si van
antes, su ayuda se escribe en el lote 3 o 4. **Lo que no se integre, no bloquea lo demás.**

## Riesgos

| Riesgo                                                                                     | Mitigación                                                               |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| La 007 sigue en curso y toca casi las mismas pantallas y `messages/`                       | Implementar después; `main` al día antes de cada lote                    |
| Textos inexactos (el código no dice qué hace cada app)                                     | Inventario con pendientes; revisión del propietario; no se inventa       |
| Volumen de traducciones (unas 150 claves por idioma, estimación)                           | Solo en los idiomas activos; textos cortos; sin revisión nativa          |
| `popover` en navegadores antiguos                                                          | Comprobar en T001 y con la matriz; degradación: texto desplegado         |
| El HTML de Economía crece con un panel por campo                                           | Medir antes y después en el lote 2                                       |
| Imágenes hostiles en `libvips`                                                             | Firma previa, solo tres formatos, límites, versión fijada y `pnpm audit` |
| `sharp` en Windows, Docker y `pnpm` (binarios opcionales y antigüedad mínima de versiones) | Comprobar al instalar en el lote 6                                       |

## Complexity Tracking

| Desviación                                          | Por qué                                                                                               | Alternativa descartada                               |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Límites de la foto fijos en código (principio VIII) | Son protecciones técnicas del decodificador, como `maxlength`; no hay criterio de negocio que ajustar | Cuatro claves en `settings` con su panel y auditoría |
