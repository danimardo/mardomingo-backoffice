import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import StepList from './StepList.svelte';

describe('StepList', () => {
	it('es una lista ordenada con título y texto opcional por paso', () => {
		const { container } = render(StepList, {
			props: { steps: [{ title: 'Descarga la app', body: 'Desde la ficha.' }, { title: 'Entra' }] }
		});

		expect(container.querySelector('ol')).not.toBeNull();
		expect(screen.getAllByRole('listitem')).toHaveLength(2);
		expect(screen.getByText('Desde la ficha.')).toBeTruthy();
	});

	it('con `plain` marca la lista para pintar los pasos sin negrita', () => {
		const { container } = render(StepList, { props: { steps: [{ title: 'Entra' }], plain: true } });

		expect(container.querySelector('ol')?.classList.contains('plain')).toBe(true);
	});

	it('numera con un contador CSS, que los lectores de pantalla anuncian', async () => {
		const { readFileSync } = await import('node:fs');
		const source = readFileSync('src/lib/components/ui/StepList.svelte', 'utf-8');

		expect(source).toContain('counter-increment: step');
		expect(source).toContain('content: counter(step)');
	});
});
