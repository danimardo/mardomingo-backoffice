import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import PageHeader from './PageHeader.svelte';

const action = createRawSnippet(() => ({ render: () => '<a href="/x">Importar</a>' }));

describe('PageHeader', () => {
	it('tiene un único h1 con el título y la descripción', () => {
		render(PageHeader, { props: { title: 'Aplicaciones', description: 'Apps de la plataforma.' } });

		expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
		expect(screen.getByRole('heading', { level: 1, name: 'Aplicaciones' })).toBeTruthy();
		expect(screen.getByText('Apps de la plataforma.')).toBeTruthy();
	});

	it('sin descripción ni acciones no pinta párrafo ni contenedor de acciones', () => {
		const { container } = render(PageHeader, { props: { title: 'Solo título' } });

		expect(container.querySelector('p')).toBeNull();
		expect(container.querySelector('.actions')).toBeNull();
	});

	it('muestra las acciones dentro de un contenedor que envuelve', () => {
		const { container } = render(PageHeader, { props: { title: 'Apps', actions: action } });

		expect(container.querySelector('.actions a')?.textContent).toBe('Importar');
		expect(container.querySelector('.page-header')).not.toBeNull();
	});
});
