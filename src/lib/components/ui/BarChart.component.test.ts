// Gráfica de barras (BE-FR-114, UX-08): sin datos no se dibuja como cero y el SVG no lleva atributos `style` (CSP).
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import BarChart from './BarChart.svelte';

const points = [
	{ label: '2026-10-01', value: 10 },
	{ label: '2026-10-02', value: null },
	{ label: '2026-10-03', value: 5 }
];

describe('BarChart', () => {
	it('dibuja una barra por dato, ninguna donde no hay datos, y sin atributos style', () => {
		const { container } = render(BarChart, { props: { points, formatTag: 'es-ES' } });

		expect(container.querySelectorAll('rect.bar')).toHaveLength(2);
		expect(container.querySelector('[style]')).toBeNull();
	});

	it('en horizontal escribe cada categoría y distingue «Sin datos»', () => {
		const { container } = render(BarChart, {
			props: { formatTag: 'es-ES', points, orientation: 'horizontal', tone: 'secondary' }
		});

		expect(screen.getByText('2026-10-02')).toBeTruthy();
		expect(screen.getByText('Sin datos')).toBeTruthy();
		expect(container.querySelectorAll('rect.bar')).toHaveLength(2);
	});

	it('sin ningún dato lo dice en lugar de dibujar', () => {
		const { container } = render(BarChart, {
			props: { formatTag: 'es-ES', points: [{ label: 'a', value: null }] }
		});

		expect(screen.getByText('Sin datos')).toBeTruthy();
		expect(container.querySelector('svg')).toBeNull();
	});
});
