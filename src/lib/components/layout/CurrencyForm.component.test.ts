import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import CurrencyForm from './CurrencyForm.svelte';

const props = {
	selected: 'auto',
	options: ['GBP', 'USD'],
	note: { currency: 'USD', date: '2026-12-24' },
	redirectTo: '/panel/comprar?paquete=x',
	formatTag: 'es-ES'
};

describe('CurrencyForm (ID-FR-017, 018)', () => {
	it('envía a la acción de moneda y conserva la página de retorno', () => {
		const { container } = render(CurrencyForm, { props });

		expect(container.querySelector('form')?.getAttribute('action')).toBe('/preferencias?/moneda');
		expect(container.querySelector('input[name="redirectTo"]')?.getAttribute('value')).toBe(
			'/panel/comprar?paquete=x'
		);
		expect(screen.getByRole('button', { name: 'Cambiar' })).toBeTruthy();
	});

	it('ofrece automática, solo euros y las monedas con tipo, con su nombre', () => {
		const { container } = render(CurrencyForm, { props });

		const options = [...container.querySelectorAll('option')];
		expect(options.map((option) => option.value)).toEqual(['auto', 'none', 'GBP', 'USD']);
		expect(options[3]?.textContent).toContain('dólar estadounidense');
		expect(screen.getByLabelText('Precio aproximado en otra moneda')).toBeTruthy();
	});

	it('la nota dice que es orientativa, con la fecha del tipo y que se cobra en euros', () => {
		const { container } = render(CurrencyForm, { props });

		const note = container.querySelector('p')?.textContent ?? '';
		expect(note).toContain('orientativa');
		expect(note).toContain('USD');
		expect(note).toContain('24/12/2026');
		expect(note).toContain('euros');
	});

	it('sin cifra a la vista no hay nota', () => {
		const { container } = render(CurrencyForm, {
			props: { ...props, selected: 'none', note: null }
		});

		expect(container.querySelector('p')).toBeNull();
	});
});
