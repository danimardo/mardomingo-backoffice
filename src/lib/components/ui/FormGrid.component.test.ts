import { readFileSync } from 'node:fs';
import { render } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import FormGrid from './FormGrid.svelte';

const cells = createRawSnippet(() => ({
	render: () =>
		'<div><div data-span="2">fecha</div><div data-span="6">email</div><div>nombre</div></div>'
}));

describe('FormGrid [UX-19]', () => {
	it('muestra a sus hijos dentro de una rejilla sin cambiar su contenido', () => {
		const { container } = render(FormGrid, { props: { children: cells } });

		expect(container.querySelector('.grid')).not.toBeNull();
		expect(container.querySelectorAll('[data-span]').length).toBe(2);
		expect(container.textContent).toContain('nombre');
	});

	it('define 12 columnas, huecos de 16 px (--space-4) y los anchos de 2 a 12', () => {
		const source = readFileSync('src/lib/components/ui/FormGrid.svelte', 'utf-8');

		expect(source).toContain('repeat(12, minmax(0, 1fr))');
		expect(source).toContain('gap: var(--space-4)');
		for (const span of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
			expect(source).toContain(`[data-span='${String(span)}']`);
		}
		expect(source).toContain('grid-column: span 12');
	});

	it('en móvil todos los campos ocupan las 12 columnas', () => {
		const source = readFileSync('src/lib/components/ui/FormGrid.svelte', 'utf-8');
		const mobile = source.slice(source.indexOf('@media (max-width: 43.75rem)'));

		expect(mobile).toMatch(/\.grid > :global\(\[data-span\]\)\s*\{\s*grid-column: span 12/);
		expect(mobile).not.toMatch(/span (?!12)\d/);
	});
});
