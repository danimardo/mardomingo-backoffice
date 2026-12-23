// W34 · `/admin/usuarios` (contracts/web-routes.md W34; BE-FR-50; T306). Búsqueda por email o id con paginación. Solo lectura:
// el formulario es GET (`q`, `pagina`). Requiere rol de administrador en cada carga.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor, searchUsers } from '$lib/server/features/accounts';
import { pageNumber } from '$lib/shared/paging';
import { ariaSortOf, sortHref, sortOf } from '$lib/shared/sorting';

/** Columnas de la URL y su columna en la consulta (BE-FR-116). */
const COLUMNS = Object.freeze(['alta', 'email', 'rol', 'estado'] as const);
const SORT_BY = Object.freeze({
	alta: 'date',
	email: 'email',
	rol: 'role',
	estado: 'state'
} as const);
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	setHeaders({ 'cache-control': 'private, no-store' });

	const query = url.searchParams.get('q') ?? '';
	const page = pageNumber(url.searchParams.get('pagina'));
	// BE-FR-116: orden en la URL; por defecto, las altas más recientes primero.
	const sort = sortOf(url.searchParams, COLUMNS, { column: 'alta', order: 'desc' });
	const result = searchUsers(getComposition().adminUsers, query, page, {
		column: SORT_BY[sort.column],
		order: sort.order
	});
	const path = resolve('/admin/usuarios');
	const header = (column: (typeof COLUMNS)[number]) => ({
		sortHref: sortHref(path, url.searchParams, sort, column, column === 'alta' ? 'desc' : 'asc'),
		sort: ariaSortOf(sort, column)
	});
	return {
		q: query,
		rows: result.rows,
		pagination: result.pagination,
		sort,
		headers: {
			alta: header('alta'),
			email: header('email'),
			rol: header('rol'),
			estado: header('estado')
		}
	};
};
