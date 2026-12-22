// W39c · `/admin/apps/importar/guia` (spec 005, IM-FR-25): descarga la guía en Markdown para que un agente de IA genere el fichero.
// Es el mismo documento que está en el repositorio (`docs/apps/`), embebido en el build. Solo el administrador.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { accessFor } from '$lib/server/features/accounts';
import guide from '../../../../../../../docs/apps/guia-fichero-aplicacion.md?raw';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return new Response(guide, {
		headers: {
			'content-type': 'text/markdown; charset=utf-8',
			'content-disposition': 'attachment; filename="guia-fichero-aplicacion.md"',
			'cache-control': 'private, no-store'
		}
	});
};
