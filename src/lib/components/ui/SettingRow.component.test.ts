// Parámetro plegable (RD-FR-16): `<details>` nativo, cerrado por defecto y abierto tras un fallo.
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import SettingRow from './SettingRow.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>cuerpo</p>' }));

describe('SettingRow [UX-24]', () => {
	it('muestra nombre, valor y «Cambiar» en el resumen y nace plegada', () => {
		const { container } = render(SettingRow, {
			props: { name: 'max_debt', value: '5000', children }
		});

		const details = container.querySelector('details');
		expect(details?.open).toBe(false);
		const summary = container.querySelector('summary');
		expect(summary?.textContent).toContain('max_debt');
		expect(summary?.textContent).toContain('5000');
		expect(summary?.textContent).toContain('Cambiar');
		expect(screen.getByText('cuerpo')).toBeInTheDocument();
	});

	it('llega abierta cuando su acción devolvió un error', () => {
		const { container } = render(SettingRow, {
			props: { name: 'max_debt', value: '5000', open: true, children }
		});

		expect(container.querySelector('details')?.open).toBe(true);
	});
});
