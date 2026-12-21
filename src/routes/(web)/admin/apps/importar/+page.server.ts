// W39b · `/admin/apps/importar` (spec 005; contracts/web-routes.md). Alta de una app y de sus operaciones desde un fichero JSON
// documentado: subir, ver la vista previa (sin escribir nada), ajustar el dinero y confirmar. Solo el administrador. Cada acción
// revalida todo desde cero y la importación es atómica y auditada con motivo. Sin JavaScript funciona igual.
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { FORMAT_VERSION } from '$lib/server/features/apps';
import { savedRedirect } from '$lib/server/forms/confirmation';
import { AppError } from '$lib/server/shared/errors';
import { failureOf } from '$lib/server/web/actions';
import {
	confirmImport,
	importLimitsOf,
	importMaxKbOf,
	previewImportForm,
	type ImportOutcome
} from '$lib/server/web/app-file';
import type { Actions, PageServerLoad } from './$types';

function adminOrThrow(locals: App.Locals) {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return access.user;
}

/** Respuesta de una acción que no termina en redirección: la vista previa o el rechazo, con su estado HTTP. */
function respond(outcome: Exclude<ImportOutcome, { kind: 'done' }>) {
	if (outcome.kind === 'rejected') {
		return fail(400, { rejection: { reason: outcome.reason, issues: outcome.issues } });
	}
	return outcome.formError === null
		? { view: outcome.view, formError: null }
		: fail(400, { view: outcome.view, formError: outcome.formError });
}

export const load: PageServerLoad = ({ locals, setHeaders }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const apps = getComposition().apps;
	const limits = importLimitsOf(apps);
	return {
		formatVersion: FORMAT_VERSION,
		maxKb: importMaxKbOf(apps),
		maxCostMicro: limits.maxOperationCostMicro,
		maxMarginPpm: limits.maxMarginPpm
	};
};

export const actions: Actions = {
	previsualizar: async ({ locals, request }) => {
		adminOrThrow(locals);
		const outcome = await previewImportForm(getComposition(), await request.formData());
		if (outcome.kind === 'done') return fail(400, { formError: 'import' });
		return respond(outcome);
	},

	confirmar: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		let outcome: ImportOutcome;
		try {
			outcome = confirmImport(getComposition(), admin.id, await request.formData());
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		if (outcome.kind !== 'done') return respond(outcome);
		const { appSlug, entryId } = outcome.result;
		redirect(303, savedRedirect(resolve(`/admin/apps/${appSlug}`), entryId));
	}
};
