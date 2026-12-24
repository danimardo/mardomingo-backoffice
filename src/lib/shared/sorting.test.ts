// Ordenación y ventana de páginas de las listas (BE-FR-116).
import { describe, expect, it } from 'vitest';
import { ariaSortOf, pageHref, pageWindow, sortHref, sortOf, type Sort } from './sorting';

const COLUMNS = Object.freeze(['date', 'email'] as const);
const FALLBACK: Sort<(typeof COLUMNS)[number]> = { column: 'date', order: 'desc' };

describe('sortOf', () => {
	it('lee la columna y el sentido admitidos', () => {
		const params = new URLSearchParams('columna=email&orden=asc');

		expect(sortOf(params, COLUMNS, FALLBACK)).toStrictEqual({ column: 'email', order: 'asc' });
	});

	it('lo desconocido vuelve al orden por defecto', () => {
		const params = new URLSearchParams('columna=otra&orden=arriba');

		expect(sortOf(params, COLUMNS, FALLBACK)).toStrictEqual(FALLBACK);
	});

	it('admite otras claves para una segunda lista', () => {
		const params = new URLSearchParams('gc=email&go=desc');
		const keys = { column: 'gc', order: 'go', page: 'gp' };

		expect(sortOf(params, COLUMNS, FALLBACK, keys)).toStrictEqual({
			column: 'email',
			order: 'desc'
		});
	});
});

describe('sortHref', () => {
	it('conserva los filtros y vuelve a la primera página', () => {
		const params = new URLSearchParams('q=ana&pagina=3');

		expect(sortHref('/lista', params, FALLBACK, 'email')).toBe(
			'/lista?q=ana&columna=email&orden=asc'
		);
	});

	it('sobre la columna activa invierte el sentido en los dos casos', () => {
		const params = new URLSearchParams();

		expect(sortHref('/lista', params, FALLBACK, 'date')).toBe('/lista?columna=date&orden=asc');
		expect(sortHref('/lista', params, { column: 'date', order: 'asc' }, 'date')).toBe(
			'/lista?columna=date&orden=desc'
		);
	});
});

describe('ariaSortOf', () => {
	it('solo la columna activa tiene sentido', () => {
		expect(ariaSortOf(FALLBACK, 'date')).toBe('descending');
		expect(ariaSortOf({ column: 'date', order: 'asc' }, 'date')).toBe('ascending');
		expect(ariaSortOf(FALLBACK, 'email')).toBe('none');
	});
});

describe('pageHref', () => {
	it('la primera página no ensucia la URL', () => {
		expect(pageHref('/lista', new URLSearchParams('pagina=2'), 1)).toBe('/lista');
		expect(pageHref('/lista', new URLSearchParams('q=a'), 2)).toBe('/lista?q=a&pagina=2');
	});
});

describe('pageWindow', () => {
	it('muestra todas las páginas cuando son pocas', () => {
		expect(pageWindow(2, 3)).toStrictEqual([1, 2, 3]);
	});

	it('acorta con saltos cuando son muchas', () => {
		expect(pageWindow(10, 30)).toStrictEqual([1, null, 9, 10, 11, null, 30]);
		expect(pageWindow(4, 30)).toStrictEqual([1, 2, 3, 4, 5, null, 30]);
	});
});
