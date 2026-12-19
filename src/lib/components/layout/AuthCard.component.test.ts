import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import AuthCard from './AuthCard.svelte';

function text(value: string) {
	return createRawSnippet(() => ({ render: () => `<p>${value}</p>` }));
}

describe('AuthCard', () => {
	it('pinta el título como el h1 de la página', () => {
		render(AuthCard, { props: { title: 'Iniciar sesión', children: text('contenido') } });

		expect(screen.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeTruthy();
	});

	it('incluye el contenido y es una superficie opaca', () => {
		const { container } = render(AuthCard, { props: { title: 'Título', children: text('hola') } });

		expect(screen.getByText('hola')).toBeTruthy();
		expect(container.querySelector('[data-surface="solid"]')).not.toBeNull();
		expect(container.querySelector('[data-surface="glass"]')).toBeNull();
	});
});
