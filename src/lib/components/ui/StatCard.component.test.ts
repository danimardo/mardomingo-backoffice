import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import StatCard from './StatCard.svelte';

describe('StatCard', () => {
	it('muestra etiqueta y valor ya formateado, sin recalcularlo', () => {
		const { container } = render(StatCard, {
			props: { label: 'Gastado', value: '12.345.678,90 €' }
		});

		expect(container.querySelector('.label')?.textContent).toBe('Gastado');
		expect(container.querySelector('.value')?.textContent).toBe('12.345.678,90 €');
		expect(container.querySelector('.hint')).toBeNull();
	});

	it('la cifra no se parte en líneas y usa cifras tabulares', async () => {
		const { readFileSync } = await import('node:fs');
		const source = readFileSync('src/lib/components/ui/StatCard.svelte', 'utf-8');

		expect(source).toContain('white-space: nowrap');
		expect(source).toContain('font-variant-numeric: tabular-nums');
	});
});
