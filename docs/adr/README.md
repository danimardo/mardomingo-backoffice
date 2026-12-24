# Decisiones de arquitectura (ADR)

Registro de las decisiones importantes y difíciles de revertir (constitución, «Gobernanza»).

- Formato: contexto, decisión, alternativas consideradas, consecuencias y estado.
- Nombre: `NNNN-titulo-en-minusculas.md`, numeración correlativa.
- Un ADR aceptado no se edita: si la decisión cambia, se escribe otro que lo sustituye y se marca
  el anterior como «Sustituido por NNNN».
- Se crea un ADR al cambiar la arquitectura, al introducir una dependencia transversal o cuando un
  plan necesita romper una regla de `ARCHITECTURE.md`.

| ADR                                                             | Título                                                                   | Estado                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------- |
| [0001](0001-monolito-sveltekit-2-dos-hosts.md)                  | Monolito SvelteKit 2 que sirve la API y la web                           | Sustituido por 0010 en lo relativo a los dos hosts |
| [0002](0002-sqlite-litestream-una-instancia.md)                 | SQLite con Litestream en una sola instancia                              | Aceptado                                           |
| [0003](0003-dinero-en-enteros-y-ledger.md)                      | Dinero en enteros, ledger de solo inserción y reservas                   | Aceptado                                           |
| [0004](0004-better-auth-sesiones-opacas.md)                     | Better Auth con sesiones opacas                                          | Aceptado                                           |
| [0005](0005-monolito-modular-por-funcionalidades.md)            | Monolito modular por funcionalidades                                     | Aceptado                                           |
| [0006](0006-form-actions-y-zod.md)                              | Form actions con helper propio y Zod como única validación               | Aceptado                                           |
| [0007](0007-fuente-canonica-del-sistema-de-diseno.md)           | Fuente canónica del sistema de diseño                                    | Sustituido por 0009                                |
| [0009](0009-sistema-de-diseno-becall-con-color-salvia.md)       | Sistema de diseño propio (BeCall) con el color verde salvia              | Aceptado                                           |
| [0008](0008-factura-referencia-compra-por-clave-foranea.md)     | La factura referencia la compra por clave foránea                        | Aceptado                                           |
| [0010](0010-un-solo-dominio-backend.md)                         | Un solo dominio para la API y la web                                     | Aceptado                                           |
| [0011](0011-sin-staging-produccion-cerrada.md)                  | Sin staging: producción cerrada hasta el lanzamiento                     | Aceptado                                           |
| [0012](0012-voz-con-dos-proveedores-y-tarifa-publicada.md)      | Voz con dos proveedores y tarifa publicada derivada                      | Aceptado                                           |
| [0013](0013-login-de-apps-de-escritorio-con-codigo-y-pkce.md)   | Inicio de sesión de apps de escritorio con código de autorización y PKCE | Aceptado                                           |
| [0014](0014-voz-solo-con-gemini-openai-obsoleto.md)             | Voz solo con Gemini; el adaptador de OpenAI queda obsoleto               | Aceptado                                           |
| [0015](0015-alta-por-invitacion-con-enlace-de-un-solo-uso.md)   | Alta por invitación con enlace de un solo uso                            | Aceptado                                           |
| [0016](0016-idiomas-rutas-y-resolucion-propia.md)               | Idiomas: prefijo opcional en las rutas públicas y resolución propia      | Aceptado                                           |
| [0017](0017-foto-de-perfil-en-sqlite-y-regenerada-con-sharp.md) | Foto de perfil en SQLite, regenerada con `sharp`                         | Propuesto                                          |
