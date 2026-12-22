// W39d · `/admin/apps/importar/esquema` (spec 005, IM-FR-25): descarga el JSON Schema del fichero de aplicación, generado del mismo
// esquema Zod que valida la importación (no puede desviarse). Solo el administrador.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { accessFor } from '$lib/server/features/accounts';
import { appFileJsonSchema } from '$lib/server/features/apps';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return new Response(`${JSON.stringify(appFileJsonSchema(), null, '\t')}\n`, {
		headers: {
			'content-type': 'application/schema+json; charset=utf-8',
			'content-disposition': 'attachment; filename="app-file.schema.json"',
			'cache-control': 'private, no-store'
		}
	});
};
