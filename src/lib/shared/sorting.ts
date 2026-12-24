// Ordenación de las listas largas (BE-FR-116, UX-09): la columna y el sentido viajan en la URL (`columna`, `orden`) y los
// encabezados son enlaces GET, así que funciona sin JavaScript. Puro: la columna solo vale si está en la lista de la ruta.

export type SortOrder = 'asc' | 'desc';

export interface Sort<Column extends string> {
	readonly column: Column;
	readonly order: SortOrder;
}

export interface SortKeys {
	readonly column: string;
	readonly order: string;
	readonly page: string;
}

const DEFAULT_KEYS: SortKeys = Object.freeze({
	column: 'columna',
	order: 'orden',
	page: 'pagina'
});

/** Orden pedido en la URL; una columna o un sentido que no existen vuelven al orden por defecto. */
export function sortOf<Column extends string>(
	params: URLSearchParams,
	columns: readonly Column[],
	fallback: Sort<Column>,
	keys: SortKeys = DEFAULT_KEYS
): Sort<Column> {
	const requested = params.get(keys.column);
	const column = columns.find((item) => item === requested) ?? fallback.column;
	const order = params.get(keys.order);
	if (order === 'asc' || order === 'desc') return { column, order };
	return { column, order: fallback.order };
}

/**
 * Enlace del encabezado de `column`: conserva el resto de la consulta, vuelve a la primera página y, si la columna ya es la
 * del orden, invierte el sentido; si no, empieza por `first`.
 */
export function sortHref<Column extends string>(
	path: string,
	params: URLSearchParams,
	current: Sort<Column>,
	column: Column,
	first: SortOrder = 'asc',
	keys: SortKeys = DEFAULT_KEYS
): string {
	const next = new URLSearchParams(params);
	const order = current.column === column ? (current.order === 'asc' ? 'desc' : 'asc') : first;
	next.set(keys.column, column);
	next.set(keys.order, order);
	next.delete(keys.page);
	return `${path}?${next.toString()}`;
}

/** Valor de `aria-sort` del encabezado. */
export function ariaSortOf<Column extends string>(
	current: Sort<Column>,
	column: Column
): 'ascending' | 'descending' | 'none' {
	if (current.column !== column) return 'none';
	return current.order === 'asc' ? 'ascending' : 'descending';
}

/** Enlaces de página que conservan el resto de la consulta. */
export function pageHref(
	path: string,
	params: URLSearchParams,
	page: number,
	key = 'pagina'
): string {
	const next = new URLSearchParams(params);
	if (page > 1) next.set(key, String(page));
	else next.delete(key);
	const query = next.toString();
	return query === '' ? path : `${path}?${query}`;
}

/** Números de página que se muestran: la primera, la última y las vecinas de la actual; `null` marca un salto. */
export function pageWindow(current: number, total: number): (number | null)[] {
	const wanted = new Set([1, total, current - 1, current, current + 1]);
	const pages = [...wanted].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
	const result: (number | null)[] = [];
	let previous = 0;
	for (const page of pages) {
		// Un solo número oculto se escribe: el salto ocuparía lo mismo.
		if (page - previous === 2) result.push(page - 1);
		else if (page - previous > 2) result.push(null);
		result.push(page);
		previous = page;
	}
	return result;
}
