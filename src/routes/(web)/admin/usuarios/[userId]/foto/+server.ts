// `GET /admin/usuarios/[userId]/foto` (spec 011): la foto de una cuenta, solo para el administrador.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { photoResponse } from '$lib/server/web/photo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, params, request }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'not_admin') error(403);
	if (access.kind !== 'allow') {
		const login = resolve('/login');
		redirect(303, login);
	}
	return photoResponse(getComposition().accounts.photos.of(params.userId), request);
};
