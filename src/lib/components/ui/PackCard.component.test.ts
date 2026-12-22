import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import PackCard from './PackCard.svelte';

const action = createRawSnippet(() => ({ render: () => '<button>Comprar por 10,00 €</button>' }));

describe('PackCard', () => {
	it('muestra nombre, créditos, precio y la acción', () => {
		render(PackCard, {
			props: { name: 'Paquete M', credits: '500 créditos', price: '10,00 €', children: action }
		});

		expect(screen.getByRole('heading', { level: 3, name: 'Paquete M' })).toBeTruthy();
		expect(screen.getByText('500 créditos')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Comprar por 10,00 €' })).toBeTruthy();
	});

	it('la cinta «más ventajoso» resalta el paquete solo si se da su texto', () => {
		const { container, unmount } = render(PackCard, {
			props: { name: 'A', credits: '1', price: '1', ribbon: 'Más ventajoso' }
		});
		expect(container.querySelector('.pack.best')).not.toBeNull();
		expect(screen.getByText('Más ventajoso')).toBeTruthy();
		unmount();

		const plain = render(PackCard, { props: { name: 'B', credits: '1', price: '1' } });
		expect(plain.container.querySelector('.pack.best')).toBeNull();
	});
});
