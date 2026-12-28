// Parámetro `[key=operationKey]` (contracts/web-routes.md W41): clave de una operación de IA dentro de su app (`improve`,
// `image-generation`, `translate_eco`…). La misma forma que admiten la API (`ai/contract.ts`) y la importación de apps:
// minúsculas, dígitos, guion y guion bajo, empezando por letra; si no cumple, la ruta no casa y responde 404.
import type { ParamMatcher } from '@sveltejs/kit';

export const match: ParamMatcher = (param) => /^[a-z][a-z0-9_-]{0,63}$/.test(param);
