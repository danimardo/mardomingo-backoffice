import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import Card from './Card.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>Contenido</p>' }));

describe('Card', () => {
	it('con título es una región con ese nombre', () => {
		render(Card, { props: { title: 'Email', id: 'email', children } });

		expect(screen.getByRole('region', { name: 'Email' })).toHaveTextContent('Contenido');
		expect(screen.getByRole('heading', { level: 2, name: 'Email' })).toHaveAttribute('id', 'email');
	});

	it('sin título no añade región ni encabezado, y el tono de peligro marca la tarjeta', () => {
		const { container } = render(Card, { props: { tone: 'danger', children } });

		expect(screen.queryByRole('region')).not.toBeInTheDocument();
		expect(screen.queryByRole('heading')).not.toBeInTheDocument();
		expect(container.querySelector('.card.danger')).not.toBeNull();
	});
});
