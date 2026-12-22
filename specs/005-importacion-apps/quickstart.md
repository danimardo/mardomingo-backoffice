# Quickstart: validación de la importación y exportación de apps

Guía de comprobación. Se ejecuta en serie y se anota el tiempo de cada paso. Referencias: [spec.md](./spec.md), [contracts/app-file-format.md](./contracts/app-file-format.md), [contracts/web-routes.md](./contracts/web-routes.md).

## 0. Línea base (antes del primer cambio)

```bash
pnpm install --frozen-lockfile        # el worktree no trae node_modules
pnpm check && pnpm lint:changed && pnpm verify:catalog && pnpm test:related src/lib/server/features/apps
```

Anotar los fallos previos (no se atribuyen a esta funcionalidad).

## 1. Por lote

```bash
pnpm verify:batch     # Prettier, catálogo aislado, lint:changed, check, arquitectura, tests afectados y dominio
pnpm lint:tokens
```

## 2. Escenarios

| Escenario          | Cómo                                                                                                                                   | Resultado esperado                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| App nueva          | Subir `docs/apps/ejemplos/secretario.app.json` en una base vacía, revisar la vista previa, confirmar                                   | App y operaciones creadas; auditoría con una entrada                                   |
| Añadir a existente | Sobre la app sembrada `secretario`, importar el fichero con `describe_prompt` y `describe_snippet`                                     | Solo se añaden esas dos; las 11 existentes, idénticas (comparar filas antes y después) |
| Nada que añadir    | Reimportar el mismo fichero                                                                                                            | Aviso «No hay operaciones nuevas»; sin botón de confirmar                              |
| Dinero             | Cambiar el tope en la vista previa; confirmar                                                                                          | La operación nace con el tope del administrador y no con el del fichero                |
| Activa sin modelo  | Marcar activa sin modelo                                                                                                               | La confirmación se bloquea con el mensaje correspondiente                              |
| Rechazos           | Batería: JSON roto, campo desconocido, modelo desconocido, tope excesivo, clave repetida, `mode: plantilla`, fichero grande, versión 2 | Ninguna crea nada; cada mensaje indica la ruta del campo                               |
| Exportar           | `GET /admin/apps/secretario/exportar`; importar el resultado en otra base                                                              | Ida y vuelta sin errores                                                               |
| Sin JavaScript     | E2E con JavaScript deshabilitado: subir, previsualizar, editar, confirmar                                                              | Funciona entero                                                                        |
| Concurrencia       | Dos confirmaciones idénticas seguidas                                                                                                  | La segunda informa «nada que añadir»; sin duplicados                                   |
| Privacidad         | Revisar logs de la importación                                                                                                         | Sin contenido del fichero ni nombres de operaciones                                    |
| Documentación      | Dar solo la guía y el esquema a un agente; validar su fichero                                                                          | Pasa esquema e importador                                                              |

## 3. Cierre

```bash
pnpm validate                         # check, lint, test:coverage, build y test:e2e
pnpm test:e2e:a11y
pnpm test:trace                       # CA de BE-FR-101..104 con test
cmp Historias.md F:\Apps\secretario2\docs\v4-backend-spec.md
```

## 4. Informe final

Qué se hizo, qué no, qué queda verificado y las comprobaciones de UX como comprobado / pendiente / no verificable / no aplica. Dejar constancia de las decisiones del propietario aplicadas (D-05 modelos del catálogo conocido y D-07 topes de 250 créditos y 4 000 000 ppm) y de la limitación de la v1 (sin modo plantilla).
