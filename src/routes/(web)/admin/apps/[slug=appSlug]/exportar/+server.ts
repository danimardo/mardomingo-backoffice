// W40b · `/admin/apps/[slug]/exportar` (spec 005, IM-FR-22 a IM-FR-24): descarga la app y sus operaciones en el mismo formato que se
// importa (copia de seguridad y ejemplo real). Solo lectura y solo para el administrador. `404` si la app no existe; `409` si algún
// dato guardado no cumple el formato (no se entrega un fichero roto).
import { error, json, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { exportApp } from '$lib/server/features/apps';
import { AppError } from '$lib/server/shared/errors';
import type { RequestHandler } from './$types';

function adminOrThrow(locals: App.Locals): void {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
}

export const GET: RequestHandler = ({ locals, params }) => {
	adminOrThrow(locals);
	let result;
	try {
		result = exportApp(getComposition().apps, params.slug);
	} catch (cause) {
		if (cause instanceof AppError && cause.code === 'UNKNOWN_APP') error(404);
		throw cause;
	}
	if (!result.ok) {
		return json(
			{ issues: result.issues },
			{ status: 409, headers: { 'cache-control': 'private, no-store' } }
		);
	}
	return new Response(`${JSON.stringify(result.file, null, '\t')}\n`, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': `attachment; filename="${params.slug}.app.json"`,
			'cache-control': 'private, no-store'
		}
	});
};
