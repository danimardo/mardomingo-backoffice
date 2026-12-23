// `/admin/usuarios/invitaciones/[id]` (spec 009; contracts/web-routes.md; IN-FR-013, 024 a 026): detalle, reenviar, anular y borrar
// datos. Anular exige motivo; borrar datos, motivo y confirmación. Requiere rol de administrador.
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor, invitationReasonIssueOf } from '$lib/server/features/accounts';
import { isConfirmed, savedEntryOf, savedRedirect } from '$lib/server/forms/confirmation';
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

const pathOf = (id: string): string =>
	`${resolve('/admin/usuarios/invitaciones')}/${encodeURIComponent(id)}`;

export const load: PageServerLoad = ({ locals, params, setHeaders, url }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const invitation = getComposition().accounts.invitations.detail(params.id);
	if (invitation === null) error(404);
	const notice = url.searchParams.get('aviso');
	return {
		invitation,
		saved: savedEntryOf(url),
		notice: notice === 'sent' || notice === 'send_failed' ? notice : null
	};
};

async function resolveWith(
	kind: 'revoke' | 'erase',
	scope: 'anular' | 'borrarDatos',
	input: { readonly adminId: string; readonly id: string; readonly form: FormData }
) {
	const value = input.form.get('motivo');
	const reason = typeof value === 'string' ? value : '';
	const issue = invitationReasonIssueOf(reason);
	if (issue !== null)
		return fail(400, { scope, errors: { motivo: issue }, values: { motivo: reason } });
	const outcome = getComposition().accounts.invitations[kind]({
		adminId: input.adminId,
		id: input.id,
		reason
	});
	if (outcome.status === 'not_found') error(404);
	if (outcome.status !== 'done') return fail(409, { scope, status: outcome.status });
	const next = savedRedirect(pathOf(input.id), outcome.auditId);
	redirect(303, next);
}

export const actions: Actions = {
	reenviar: async ({ locals, params }) => {
		const admin = adminOrThrow(locals);
		const outcome = await getComposition().accounts.invitations.resend({
			adminId: admin.id,
			id: params.id
		});
		if (outcome.status === 'not_found') error(404);
		if (outcome.status === 'too_soon')
			return fail(429, {
				scope: 'reenviar',
				status: outcome.status,
				seconds: Math.ceil(outcome.waitMs / 1000)
			});
		if (outcome.status !== 'resent')
			return fail(409, { scope: 'reenviar', status: outcome.status });
		const next = `${pathOf(params.id)}?aviso=${outcome.sent ? 'sent' : 'send_failed'}`;
		redirect(303, next);
	},
	anular: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		return resolveWith('revoke', 'anular', { adminId: admin.id, id: params.id, form });
	},
	borrarDatos: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form))
			return fail(400, { scope: 'borrarDatos', status: 'unconfirmed' as const });
		return resolveWith('erase', 'borrarDatos', { adminId: admin.id, id: params.id, form });
	}
};
