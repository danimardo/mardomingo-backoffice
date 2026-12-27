import { render, screen, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import BalanceHero from './BalanceHero.svelte';
import Card from './Card.svelte';
import DataTable from './DataTable.svelte';
import PackCard from './PackCard.svelte';
import StatCard from './StatCard.svelte';

const help = { purpose: 'Sirve para probar.' };
const children = createRawSnippet(() => ({ render: () => '<p>Contenido</p>' }));
const button = (subject: string) =>
	screen.queryByRole('button', { name: `Ayuda sobre ${subject}` });

describe('ayuda en tarjetas, cifras y columnas (spec 011)', () => {
	it('Card usa el título como asunto y pone el «?» en su fila', () => {
		render(Card, { props: { id: 'tarjeta', title: 'Sesiones', help, children } });

		expect(button('Sesiones')?.getAttribute('popovertarget')).toBe('tarjeta-help');
		const head = screen.getByRole('heading', { name: 'Sesiones' }).parentElement;
		expect(head?.className).toContain('card-head');
		expect(head?.contains(button('Sesiones'))).toBe(true);
	});

	it('Card sin título usa helpId y helpSubject', () => {
		render(Card, { props: { help, helpId: 'compra', helpSubject: 'Compra', children } });

		expect(button('Compra')?.getAttribute('popovertarget')).toBe('compra-help');
	});

	it('BalanceHero, PackCard y StatCard pintan el botón solo si hay ayuda', () => {
		render(BalanceHero, { props: { label: 'Saldo', amount: '1', help } });
		render(PackCard, {
			props: { name: 'Básico', credits: '1', price: '1 €', help, helpId: 'paquete-1' }
		});
		render(StatCard, { props: { label: 'Reservado', value: '0', help, helpId: 'reservado' } });
		render(StatCard, { props: { label: 'Total', value: '0' } });

		expect(button('Saldo')).not.toBeNull();
		expect(button('Básico')).not.toBeNull();
		expect(button('Reservado')).not.toBeNull();
		expect(button('Total')).toBeNull();
	});

	it('DataTable pone la ayuda en el encabezado sin cambiar el nombre de la columna', () => {
		render(DataTable, {
			props: {
				caption: 'Bolsas',
				columns: [{ key: 'tipo', label: 'Tipo', help }],
				rows: [['Gratis']]
			}
		});

		const header = screen.getByRole('columnheader', { name: 'Tipo' });
		expect(within(header).getByRole('button', { name: 'Ayuda sobre Tipo' })).toHaveAttribute(
			'popovertarget',
			'col-tipo-help'
		);
	});

	it('DataTable repite el botón en la primera tarjeta sin repetir el panel', () => {
		const { container } = render(DataTable, {
			props: {
				caption: 'Bolsas',
				columns: [{ key: 'tipo', label: 'Tipo', help }],
				rows: [['Gratis'], ['Comprados']]
			}
		});

		const triggers = [...container.querySelectorAll('[popovertarget="col-tipo-help"].trigger')];
		expect(triggers.map((trigger) => trigger.closest('th, td')?.tagName)).toEqual(['TH', 'TD']);
		expect(container.querySelectorAll('#col-tipo-help')).toHaveLength(1);
	});
});
