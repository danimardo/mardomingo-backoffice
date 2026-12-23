import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import FilterBar from './FilterBar.svelte';

const field = createRawSnippet(() => ({
	render: () => '<label>Desde <input name="desde" type="date" /></label>'
}));

describe('FilterBar', () => {
	it('es un formulario GET con nombre y botón «Aplicar» visible, sin JavaScript', () => {
		render(FilterBar, { props: { label: 'Filtros', applyLabel: 'Aplicar', children: field } });

		const form = screen.getByRole('form', { name: 'Filtros' });
		expect(form.getAttribute('method')?.toLowerCase()).toBe('get');
		expect(screen.getByRole('button', { name: 'Aplicar' }).getAttribute('type')).toBe('submit');
		expect(screen.getByLabelText('Desde')).toBeTruthy();
	});

	it('envuelve en una rejilla con pistas compartidas por fila', async () => {
		const { readFileSync } = await import('node:fs');
		const source = readFileSync('src/lib/components/ui/FilterBar.svelte', 'utf-8');

		expect(source).toContain('repeat(auto-fill');
		expect(source).toContain('field-rows');
	});
});
