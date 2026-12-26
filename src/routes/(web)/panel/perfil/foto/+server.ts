// `GET /panel/perfil/foto` (spec 011): la foto propia. El id sale de la sesión, nunca de la URL.
import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { photoResponse } from '$lib/server/web/photo';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, request }) => {
	const access = accessFor(locals.user, 'verified');
	if (access.kind !== 'allow') {
		const login = resolve('/login');
		redirect(303, login);
	}
	return photoResponse(getComposition().accounts.photos.of(access.user.id), request);
};
