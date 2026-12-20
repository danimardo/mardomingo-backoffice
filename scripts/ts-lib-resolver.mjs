// Resolvedor de Node para ejecutar servicios del servidor fuera de SvelteKit y de Vitest (`scripts/seed-lexvox-local.mjs`):
// `$lib/...` apunta a `src/lib/...`, los imports sin extensión se resuelven a `.ts` y los de carpeta, a su `index.ts`.
// `fichero?raw` (sintaxis de Vite) devuelve el texto del fichero. No añade dependencias. Para los simuladores de `tests/mock-servers` existe el más sencillo `perf-ts-resolver.mjs`.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LIB = resolvePath(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib');

/** Primer fichero existente entre `base`, `base.ts` y `base/index.ts`, o `undefined`. */
function tsFileOf(base) {
	for (const candidate of [base, `${base}.ts`, resolvePath(base, 'index.ts')]) {
		if (/\.[cm]?[jt]s$/.test(candidate) && existsSync(candidate) && statSync(candidate).isFile()) {
			return candidate;
		}
	}
	return undefined;
}

/** Ruta absoluta de un especificador `$lib/...` o relativo (respecto al módulo que lo importa), o `undefined`. */
function pathOf(specifier, parentURL) {
	if (specifier.startsWith('$lib/')) return resolvePath(LIB, specifier.slice('$lib/'.length));
	if (specifier.startsWith('.') && parentURL?.startsWith('file:')) {
		return resolvePath(dirname(fileURLToPath(parentURL)), specifier);
	}
	return undefined;
}

export async function resolve(specifier, context, nextResolve) {
	if (specifier.endsWith('?raw')) {
		const file = pathOf(specifier.slice(0, -'?raw'.length), context.parentURL);
		if (file !== undefined) return { url: `${pathToFileURL(file).href}?raw`, shortCircuit: true };
	}
	if (specifier.startsWith('$lib/')) {
		const found = tsFileOf(resolvePath(LIB, specifier.slice('$lib/'.length)));
		if (found !== undefined) return nextResolve(pathToFileURL(found).href, context);
	}
	try {
		return await nextResolve(specifier, context);
	} catch (error) {
		const base = pathOf(specifier, context.parentURL);
		const found = base === undefined ? undefined : tsFileOf(base);
		if (found !== undefined) return nextResolve(pathToFileURL(found).href, context);
		throw error;
	}
}

export async function load(url, context, nextLoad) {
	if (url.endsWith('?raw')) {
		const text = readFileSync(fileURLToPath(url.slice(0, -'?raw'.length)), 'utf8');
		return {
			format: 'module',
			source: `export default ${JSON.stringify(text)};`,
			shortCircuit: true
		};
	}
	return nextLoad(url, context);
}
