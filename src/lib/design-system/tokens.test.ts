import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Rediseño 004 (T004): `--surface-selected` y `--border-warning` se derivan de tokens semánticos (`--interactive-primary`,
// `--status-warning`) que cada tema redefine en el mismo `:root`. El generador los escribe una sola vez; el tema oscuro
// (`data-theme='dark'`) y el bloque «Sistema» (`prefers-color-scheme`) los heredan con sus propios valores.
const css = readFileSync('src/lib/design-system/tokens.css', 'utf-8');
const dark = css.indexOf(":root[data-theme='dark']");
const system = css.indexOf('@media (prefers-color-scheme: dark)');

describe('tokens del rediseño', () => {
	it('definen --surface-selected y --border-warning con la mezcla acordada', () => {
		expect(css).toMatch(
			/--surface-selected:\s*color-mix\(in srgb, var\(--interactive-primary\) 10%, transparent\);/
		);
		expect(css).toMatch(
			/--border-warning:\s*color-mix\(in srgb, var\(--status-warning\) 40%, transparent\);/
		);
	});

	it('el tema oscuro y el de «Sistema» redefinen los tokens de los que dependen', () => {
		expect(dark).toBeGreaterThan(0);
		expect(system).toBeGreaterThan(dark);
		for (const block of [css.slice(dark, system), css.slice(system)]) {
			expect(block).toMatch(/--interactive-primary:/);
			expect(block).toMatch(/--status-warning:/);
		}
	});
});
