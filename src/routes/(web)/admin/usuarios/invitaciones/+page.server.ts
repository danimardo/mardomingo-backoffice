// `/admin/usuarios/invitaciones` (spec 009; IN-FR-024): lista paginada y ordenable. Solo lectura; requiere administrador.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor, type InvitationOrder } from '$lib/server/features/accounts';
import type { PageServerLoad } from './$types';

const ORDERS: readonly InvitationOrder[] = Object.freeze(['fecha', 'correo', 'saldo', 'estado']);

export const load: PageServerLoad = ({ locals, setHeaders, url }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	setHeaders({ 'cache-control': 'private, no-store' });
	const order = ORDERS.find((item) => item === url.searchParams.get('orden')) ?? 'fecha';
	const requested = url.searchParams.get('dir');
	// Por defecto, lo más reciente primero; las demás columnas, de menor a mayor.
	const direction =
		requested === 'asc' || requested === 'desc' ? requested : order === 'fecha' ? 'desc' : 'asc';
	const page = Number(url.searchParams.get('pagina') ?? '1');
	const list = getComposition().accounts.invitations.list({
		page: Number.isInteger(page) ? page : 1,
		order,
		direction
	});
	return { ...list, order, direction };
};
