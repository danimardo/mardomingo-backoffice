// FeatureGrid (rediseño 004, T054): título, lista de ventajas y un icono decorativo por cada una.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import FeatureGrid from './FeatureGrid.svelte';

describe('FeatureGrid', () => {
	it('pinta el título, y cada ventaja con su icono decorativo', () => {
		const { container } = render(FeatureGrid, {
			props: {
				eyebrow: 'Y además',
				title: 'Bajo el capó',
				features: [
					{ icon: 'user', title: 'Una cuenta', text: 'Para todas' },
					{ icon: 'wallet', title: 'Un saldo', text: 'Compartido' }
				]
			}
		});

		expect(screen.getByRole('heading', { name: 'Bajo el capó' })).toBeTruthy();
		expect(screen.getAllByRole('listitem')).toHaveLength(2);
		expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
		expect(container.querySelector('[data-surface="glass"]')).toBeNull();
	});
});
