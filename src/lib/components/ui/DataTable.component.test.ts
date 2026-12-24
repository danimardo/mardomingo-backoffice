// Tabla de datos (DS-06, UX-09; T257): encabezados con alcance de columna, orden marcado y enlazado por GET, y nombre accesible.
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import DataTable from './DataTable.svelte';

const columns = [
	{ key: 'date', label: 'Fecha', sortHref: '?orden=fecha', sort: 'ascending' as const },
	{ key: 'credits', label: 'Créditos', align: 'end' as const }
];

describe('DataTable', () => {
	it('los encabezados son de columna y el orden actual se anuncia', () => {
		render(DataTable, {
			props: { caption: 'Movimientos', columns, rows: [['11/10/2026', '10,5']] }
		});

		const date = screen.getByRole('columnheader', { name: 'Fecha' });
		expect(date.getAttribute('scope')).toBe('col');
		expect(date.getAttribute('aria-sort')).toBe('ascending');
		expect(screen.getByRole('link', { name: 'Fecha' }).getAttribute('href')).toBe('?orden=fecha');
	});

	it('la tabla tiene su título accesible y la región con nombre es enfocable', () => {
		const { container } = render(DataTable, {
			props: { caption: 'Movimientos', columns, rows: [] }
		});

		expect(screen.getByRole('table', { name: 'Movimientos' })).toBeTruthy();
		expect(container.querySelector('.scroll')?.getAttribute('tabindex')).toBe('0');
	});

	it('las cifras de la columna numérica van alineadas al final', () => {
		render(DataTable, {
			props: { caption: 'Movimientos', columns, rows: [['11/10/2026', '10,5']] }
		});

		expect(screen.getByRole('cell', { name: '10,5' }).classList.contains('num')).toBe(true);
	});
});

describe('DataTable en móvil: filas-tarjeta (RD-FR-07) [UX-22]', () => {
	it('cada celda lleva la etiqueta de su columna y conserva los roles de tabla', () => {
		const { container } = render(DataTable, {
			props: { caption: 'Movimientos', columns, rows: [['11/10/2026', '10,5']] }
		});

		const cells = [...container.querySelectorAll('td')];
		expect(cells.map((cell) => cell.getAttribute('data-l'))).toEqual(['Fecha', 'Créditos']);
		expect(container.querySelector('table')?.getAttribute('role')).toBe('table');
		expect(container.querySelector('tbody tr')?.getAttribute('role')).toBe('row');
		expect(cells.every((cell) => cell.getAttribute('role') === 'cell')).toBe(true);
	});

	it('define la vista de tarjetas a 43,75 rem y oculta el encabezado solo a la vista', () => {
		const source = readFileSync('src/lib/components/ui/DataTable.svelte', 'utf-8');

		expect(source).toContain('@media (max-width: 43.75rem)');
		expect(source).toContain('content: attr(data-l)');
		expect(source).toContain('clip-path: inset(50%)');
		expect(source).not.toMatch(/thead\s*\{[^}]*display:\s*none/);
	});
});

describe('DataTable ordenable (BE-FR-116)', () => {
	it('el encabezado de orden es un enlace GET y anuncia el sentido', () => {
		render(DataTable, {
			props: {
				caption: 'Lista',
				columns: [
					{ key: 'a', label: 'Fecha', sortHref: '?orden=asc', sort: 'descending' },
					{ key: 'b', label: 'Importe', sortHref: '?columna=b', sort: 'ascending' }
				],
				rows: [['1', '2']]
			}
		});

		expect(screen.getByRole('link', { name: 'Fecha' }).getAttribute('href')).toBe('?orden=asc');
		expect(screen.getByRole('columnheader', { name: 'Fecha' }).getAttribute('aria-sort')).toBe(
			'descending'
		);
		expect(screen.getByRole('link', { name: 'Importe' })).toBeTruthy();
	});
});
