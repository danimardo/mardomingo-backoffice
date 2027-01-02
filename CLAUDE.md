# Cuenta Mardomingo (mardomingo-backoffice)

Backend multi-app de IA: API (apps cliente con token Bearer) y web
(registro, panel de usuario, panel de administración), ambas en un solo dominio,
`backend.mardomingo.com` (ADR 0010). Primera app
cliente: Secretario AI. SvelteKit 2 + Svelte 5 + TypeScript, SQLite con Drizzle, Better Auth,
desplegado con Docker en Coolify.

**Idioma:** responde, documenta y escribe los mensajes de commit en español. Los identificadores
del código, las tablas y las columnas, en inglés.

## Fuentes de verdad

Si se contradicen, manda la primera:

1. `.specify/memory/constitution.md`: cómo se construye (stack y versiones fijadas, capas,
   dinero, privacidad, seguridad, logging, validación, accesibilidad, diseño, puertas del CI y
   definición de terminado).
2. `Historias.md`: qué se construye (requisitos `BE-FR-XX` con sus `CA`, testing en la sección 15
   y experiencia de usuario en la sección 16).
3. `ARCHITECTURE.md`: dónde va cada cosa, fronteras entre funcionalidades, flujos y el
   «Architecture Check» de cada plan. Las decisiones y sus alternativas, en `docs/adr/`.
4. Sistema de diseño: hasta L01, `Design/`; desde L01, `src/lib/design-system/` y
   `src/lib/components/{ui,layout}/` (ADR 0009). Adaptaciones pendientes en `Historias.md` 16.2.
   Reglas de interfaz UXEF 1.0.0 en `docs/ui/uxef/` (carga selectiva: `CORE.md` e `INDEX.md`) y contrato de
   regiones en `docs/ui/arquitectura-visual.md` (vinculante, principio XIII).
5. `specs/NNN-*/`: especificación, plan y tareas de cada funcionalidad, generados con Spec Kit.

Una contradicción no se resuelve en silencio: se informa y se enmienda uno de los documentos.

## Flujo de trabajo (Spec Kit)

`/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze`
→ `/speckit-implement` → `/speckit-converge`. La constitución solo se cambia con
`/speckit-constitution`.

- En `/speckit-plan`, lee `ARCHITECTURE.md` y añade después del «Constitution Check» la sección
  «Architecture Check» (sección 12), con las aristas nuevas entre funcionalidades.

- Cada especificación cita los `BE-FR` que cubre. El trabajo va por lotes (L01–L16,
  `Historias.md` 15.6), y cada lote cierra con su checkpoint (15.29).
- Ramas: `main` (producción, único entorno; ADR 0011) y ramas de trabajo `NNN-nombre-corto`, creadas por Spec
  Kit. Commits con Conventional Commits.

## Localizar el código

El servidor es un monolito modular: `src/lib/server/features/<funcionalidad>/` (`index.ts` como API
pública y, si hacen falta, `domain/`, `service.ts`, `repository.ts`, `schema.ts`, `contract.ts`,
`events.ts` y `presenters.ts`). La tabla de funcionalidades con su orden, tablas, requisitos y
dependencias permitidas está en `ARCHITECTURE.md` (sección 3); dónde va cada cosa, en la sección 7.

- Busca primero el `BE-FR` en esa tabla para saber qué funcionalidad toca.
- Desde otra funcionalidad o desde una ruta, importa **solo** su `index.ts`, y solo de las
  funcionalidades anteriores en el orden. Nunca leas tablas ajenas. Solo `credits` escribe en el
  saldo.
- Si una tarea necesita romper una frontera, detente y propón un cambio de diseño o un ADR.

## Comandos

Los scripts son los de la constitución («Scripts estándar») y `Historias.md` 15.25, ya creados en L01. Tiempos medidos el 2026-10-10 en Windows, en serie (T064, `specs/001-cuenta-mardomingo-v4/research.md`): `check` 19 s, `lint` 53 s, `lint:changed` 14 s (sin cambios), `lint:tokens` 1 s, `test` 23 s, `test:coverage` 25 s, `build` 22 s, `test:http` 10 s, `test:e2e:smoke` 8 s y `test:e2e:a11y` 12 s en Chromium. `pnpm validate` se ejecutará completo en el checkpoint de L01 (T066).

| Script                                                                     | Uso                                                                                                                 |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                                                               | `svelte-kit sync` + `svelte-check` sin avisos                                                                       |
| `pnpm lint`                                                                | Prettier + ESLint sin avisos (nivel historia, PR y CI)                                                              |
| `pnpm lint:changed`                                                        | ESLint solo sobre lo modificado (nivel lote)                                                                        |
| `pnpm verify:batch`                                                        | Cierre de lote: Prettier, catálogo aislado, lint:changed, check, arquitectura, tests afectados y dominio            |
| `pnpm lint:tokens`                                                         | Sin colores literales fuera de los tokens                                                                           |
| `pnpm verify:catalog`                                                      | Nadie importa `src/lib/design-catalog/` y `ACTIVOS.md` coincide con lo promovido (<1 s; puerta 10 y `verify:batch`) |
| `pnpm test` / `pnpm test:coverage`                                         | Vitest: unit, componente e integración (sin `http`)                                                                 |
| `pnpm test:related <ficheros>`                                             | Tests afectados por un cambio (nivel edición)                                                                       |
| `pnpm test:http`                                                           | Hooks y API contra el build                                                                                         |
| `pnpm test:trace`                                                          | Lista los `CA` y `UX-xx` sin test                                                                                   |
| `pnpm test:e2e` / `test:e2e:smoke` / `test:e2e:critical` / `test:e2e:a11y` | Playwright contra el build                                                                                          |
| `pnpm build`                                                               | Build de producción (sin secretos)                                                                                  |
| `pnpm validate`                                                            | `check`, `lint`, `test:coverage`, `build` y `test:e2e`, en ese orden, parando en el primer fallo                    |
| `pnpm test:e2e:cross-browser`                                              | E2E en Chromium, Firefox, WebKit y WebKit móvil (la matriz completa de navegadores).                                |
| `pnpm test:e2e:visual`                                                     | Regresión visual (8–10 capturas). **Solo dentro del contenedor oficial de Playwright**; nunca en Windows.           |
| `pnpm test:mutation`                                                       | Stryker incremental sobre el dominio. Umbral de partida del 60 % (`stryker.config.mjs`). Tarda horas.               |
| `pnpm perf:seed <ruta> [cuentas]`                                          | Prepara una base SQLite migrada con cuentas y bolsas de crédito, con semilla fija (T274).                           |
| `pnpm perf:load <URL> [sesiones] [segundos] [pausa-ms]`                    | Carga de laboratorio: sesiones que recorren las páginas públicas; informa de p50, p95 y errores (T274).             |

Qué ejecutar en cada nivel (edición, lote, historia o PR): `Historias.md` 15.24. El test de
arquitectura se ejecuta siempre al cerrar un lote: `test:related` no lo selecciona.

Gestor de paquetes: **pnpm** (no uses npm ni yarn). Node 24.21.0 y pnpm 12.10.0.

### Operaciones y smoke tras despliegue

- Para desplegar en producción (Coolify, NPM, claves reales, Litestream, acceso restringido): `docs/operaciones/puesta-en-produccion.md`.
- Procedimientos de operación en `docs/operaciones/`: `restauracion.md` (simulacro de restauración de Litestream, T372) y
  `verificacion-staging.md` (proxy e IP real, T373, y verificaciones manuales; sin staging, se hacen en producción cerrada, ADR 0011).
- LexVox (spec 002): `lexvox-configuracion.md` (alta de la app y de sus 15 operaciones) y `privacidad-ia.md` (verificación de privacidad, con lo que
  sigue sin verificar).
- Antes de tocar migraciones o pagos: `docs/operaciones/migraciones.md` (orden de despliegue, consulta previa y vuelta atrás de
  cada migración) y `docs/operaciones/pagos.md` (tratamiento manual de los reembolsos anteriores a la migración 0018).
- Tras cada despliegue, `e2e/smoke.spec.ts` contra la URL desplegada (solo lectura, sin crear datos en producción) más
  `GET /api/v1/health` (T374). En local, `pnpm test:e2e:smoke` contra el build.

## Reglas de trabajo

- **No ejecutes check, lint y tests a la vez.** Encadénalos y anota cuánto tarda cada uno.
- En el nivel de lote usa `lint:changed`. El lint completo es para la historia, el PR y el CI. No
  esperes en segundo plano a un lint completo que tarde decenas de minutos: páralo y usa el parcial.
- **Mide antes de optimizar**: sin el número de antes y el de después, una optimización no cuenta.
- Los tests de datos no ejecutan el `load` ni el layout. Para eso hacen falta un test de carga o un
  E2E contra el build.
- Un test que falla una vez bajo carga y luego pasa es contención, no un test inestable: ejecútalo
  aislado y mira el uso de la máquina antes de tocarlo.
- **No declares terminado ni verificado lo que no has ejecutado.** Dilo expresamente («no
  verificado») e indica qué falta.
- No rebajes umbrales ni ocultes fallos para que algo pase (constitución, «Política de errores y
  avisos»).
- No añadas dependencias ni cambies versiones fijadas sin justificarlo en el plan.

## Límites

- **No hagas commit ni push sin autorización explícita.** Antes de cada commit revisa
  `git status` y no incluyas ficheros ajenos a la tarea.
- No leas ni muestres secretos (`.env*` salvo `.env.example`, claves y tokens).
- No modifiques a mano `.specify/` ni `.claude/skills/speckit-*`: los gestiona Spec Kit (la
  constitución, solo con `/speckit-constitution`).
- Un ADR aceptado y ya integrado no se edita: se sustituye por otro (`docs/adr/README.md`).
- El sistema de diseño solo se cambia con aprobación, de forma centralizada (tokens y
  componentes), nunca con estilos locales.
- No borres ni sobrescribas especificaciones ya cerradas en `specs/`.

## Interfaz

- Antes de crear un componente, busca en `components/ui/`, `components/layout/` y el sistema de
  diseño, y en el catálogo `src/lib/design-catalog/` (`INDICE.md`): de ahí se **promueve** según
  `ACTIVOS.md`; el catálogo nunca se importa. Las variantes nuevas se añaden ahí.
- Sin colores literales ni paleta de Tailwind: solo tokens. El cristal, según el
  principio XIII. Iconos con el componente `Icon` del sistema de diseño.
- Enlaces con `resolve()`, mutaciones con form actions y filtros por formulario GET. Prueba sin
  JavaScript: nada crítico depende de él salvo el captcha del registro.

## Entorno (Windows)

- Hay dos shells: Bash (Git Bash) y PowerShell 5.1, cada una con su sintaxis.
- Si un comando falla por rutas, comillas o _heredocs_ largos, escribe el fichero con la
  herramienta de escritura en lugar de repetirlo.
- En Node usa rutas de Windows (`cygpath -w`): el `/tmp` de Git Bash no es el `/tmp` que ve Node.
- Las capturas de regresión visual solo se generan en el contenedor oficial de Playwright, nunca
  en Windows (`Historias.md` 15.18).

## Terminado

Una tarea está terminada cuando cumple la definición de la constitución («Definición de terminado»)
y, según su alcance, la _Definition of Checkpoint_ o la _Definition of Done_ de `Historias.md`
(15.29 y 15.30). Si tiene interfaz, se informa de cada comprobación de UX como comprobado,
pendiente, no verificable o no aplica.

## Dudas antes de implementar

- **Ronda previa, siempre.** Con el plan y las tareas listos y antes de escribir código, recorre cada tarea como si fueras a implementarla. Anota toda decisión que falte: comportamiento visible, textos, casos límite, datos, contratos, dependencias nuevas, cuentas, credenciales y permisos que harán falta. Si no consta y aún no hay tareas hechas, hazla primero. Si la implementación ya está empezada, no te pares a hacerla: la pide la persona, con `/ronda-dudas` en Claude Code, y cubre solo las tareas pendientes.
- **Pregunta ahora, con la persona delante.** Hazle juntas todas las preguntas que afecten a lo que hace la aplicación, aunque ya tengas una opción preferida. En cada una explica con palabras sencillas qué se decide, las opciones, qué cambia con cada una y cuál recomiendas. Quiere estas preguntas: le ayudan a entender la aplicación y a decidir mejor. Lo técnico que no se nota al usarla lo decides tú.
- **Déjalo escrito.** Guarda las respuestas en `decisiones.md`, junto a la especificación, y corrige especificación, plan y tareas. No empieces con dudas abiertas ni con listas de comprobación a medias. Si no hay ninguna duda, dilo.
- **Durante la implementación no preguntes.** La persona puede estar durmiendo. Ante una duda nueva, toma la opción más prudente que se pueda deshacer, anótala en `decisiones.md` y sigue. Si no se puede deshacer, cambia el alcance o necesita su permiso, deja pendiente solo esa tarea y continúa con las demás. Entrega todo lo pendiente junto al final.
- **No amplía permisos.** Lo que aquí requiere autorización la sigue requiriendo: se pide en la ronda previa o queda pendiente. Borrar temporales, cachés y carpetas que se regeneran no la necesita.
