// Enlaces a páginas públicas (spec 007, BE-FR-118; ADR 0016): el tipo de `resolve()` sigue admitiendo la dirección sin
// parámetro (`/precios`), que perdería el idioma de la pantalla. Se enlaza con el id de ruta y `lang`.
import { describe, expect, it } from 'vitest';
import { sourceFiles } from './source';
import { readFileSync } from 'node:fs';

const UNLOCALIZED =
	/\bresolve\(\s*['"`](?:\/|\/(?:precios|terminos|privacidad|cookies|uso-aceptable)|\/apps\/[^'"`]*)['"`]/g;

describe('enlaces a páginas públicas', () => {
	it.each(["resolve('/')", "resolve('/precios')", 'resolve(`/apps/${slug}`)'])(
		'detecta %s',
		(code) => {
			expect(code.match(UNLOCALIZED)).toHaveLength(1);
		}
	);

	it.each(["resolve('/panel')", "resolve('/(web)/(public)/[[lang=publicLocale]]', { lang })"])(
		'admite %s',
		(code) => {
			expect(code.match(UNLOCALIZED)).toBeNull();
		}
	);

	it('ningún fichero de src/ enlaza una página pública sin el parámetro de idioma', () => {
		const offenders = sourceFiles().flatMap(({ path }) =>
			(readFileSync(path, 'utf8').match(UNLOCALIZED) ?? []).map((found) => `${path}: ${found}`)
		);
		expect(offenders).toStrictEqual([]);
	});
});
