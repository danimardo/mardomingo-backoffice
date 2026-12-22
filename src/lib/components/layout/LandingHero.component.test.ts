// LandingHero (rediseño 004, T054): único cristal de la portada, con título `h1`, frase destacada, acciones y nota.
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import LandingHero from './LandingHero.svelte';

const actions = createRawSnippet(() => ({ render: () => '<a href="/registro">Crear cuenta</a>' }));

describe('LandingHero', () => {
	it('es una región de cristal con su `h1`, la frase destacada, la acción y la nota', () => {
		const { container } = render(LandingHero, {
			props: { title: 'Cuenta', eyebrow: 'Por uso', lead: 'Un saldo.', note: 'Sin cuotas', actions }
		});

		expect(screen.getByRole('region', { name: 'Cuenta' }).getAttribute('data-surface')).toBe(
			'glass'
		);
		expect(screen.getByRole('heading', { level: 1, name: 'Cuenta' })).toBeTruthy();
		expect(container.querySelector('strong')?.textContent).toBe('Por uso.');
		expect(screen.getByRole('link', { name: 'Crear cuenta' })).toBeTruthy();
		expect(screen.getByText('Sin cuotas')).toBeTruthy();
	});

	it('sin frase ni nota no deja huecos vacíos', () => {
		const { container } = render(LandingHero, {
			props: { title: 'Cuenta', lead: 'Un saldo.', actions }
		});

		expect(container.querySelector('strong')).toBeNull();
		expect(container.querySelectorAll('p')).toHaveLength(1);
	});
});
