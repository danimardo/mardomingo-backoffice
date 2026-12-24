// W46 · `/admin/auditoria` (contracts/web-routes.md W46; BE-FR-55; T303). Lista de la auditoría con filtros GET (entidad, acción,
// día) y paginación. Solo lectura: no tiene acciones. Requiere rol de administrador en cada carga.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { auditPage } from '$lib/server/features/audit';
import { madridPeriodBounds } from '$lib/shared/dates';
import { pageNumber } from '$lib/shared/paging';
import { ariaSortOf, sortHref, sortOf } from '$lib/shared/sorting';
import type { PageServerLoad } from './$types';

/** Columnas de la URL y su columna en la consulta (BE-FR-116). */
const COLUMNS = Object.freeze(['fecha', 'accion', 'entidad'] as const);
const SORT_BY = Object.freeze({ fecha: 'date', accion: 'action', entidad: 'entity' } as const);

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	setHeaders({ 'cache-control': 'private, no-store' });

	const desde = url.searchParams.get('desde');
	const hasta = url.searchParams.get('hasta');
	// Cada filtro de día es un día civil de Madrid: `desde` desde sus 00:00 y `hasta` hasta su último milisegundo.
	const from = desde === null ? null : madridPeriodBounds(desde, desde);
	const to = hasta === null ? null : madridPeriodBounds(hasta, hasta);
	const page = pageNumber(url.searchParams.get('pagina'));
	const entity = url.searchParams.get('entidad') || null;
	const action = url.searchParams.get('accion') || null;
	const sort = sortOf(url.searchParams, COLUMNS, { column: 'fecha', order: 'desc' });
	const result = auditPage(getComposition().db, {
		entity,
		action,
		fromMs: from === null ? null : from.fromMs,
		toMs: to === null ? null : to.toMs,
		page,
		sortBy: SORT_BY[sort.column],
		order: sort.order
	});
	const path = resolve('/admin/auditoria');
	const header = (column: (typeof COLUMNS)[number]) => ({
		sortHref: sortHref(path, url.searchParams, sort, column, column === 'fecha' ? 'desc' : 'asc'),
		sort: ariaSortOf(sort, column)
	});
	return {
		filters: {
			entidad: entity ?? '',
			accion: action ?? '',
			desde: url.searchParams.get('desde') ?? '',
			hasta: url.searchParams.get('hasta') ?? ''
		},
		total: result.total,
		sort,
		headers: { fecha: header('fecha'), accion: header('accion'), entidad: header('entidad') },
		rows: result.rows.map((row) => ({
			id: row.id,
			action: row.action,
			entity: row.entity,
			entityId: row.entityId,
			reason: row.reason,
			createdAt: new Date(row.createdAt).toISOString()
		})),
		pagination: result.pagination
	};
};
