// `/admin/usuarios/invitar` (spec 009; contracts/web-routes.md; IN-FR-001 a 008, 012). Dos pasos: `revisar` no escribe nada y
// enseña lo que se va a enviar con sus avisos; `enviar` solo con `confirmado=true` y la clave del formulario, de modo que
// repetirlo no crea ni envía otra. Requiere rol de administrador.
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor, EXPIRY_DAYS_DEFAULT } from '$lib/server/features/accounts';
import { getSetting } from '$lib/server/features/apps';
import { eurCentsOfCredits } from '$lib/server/features/credits';
import { isConfirmed } from '$lib/server/forms/confirmation';
import { invitationFormValues, parseInvitationForm } from '$lib/server/web/invitation-form';
import { failureOf } from '$lib/server/web/actions';
import { enabledLocales } from '$lib/server/web/locale';
import { AppError } from '$lib/server/shared/errors';
import type { Actions, PageServerLoad } from './$types';

const KEY_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

function adminOrThrow(locals: App.Locals) {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return access.user;
}

export const load: PageServerLoad = ({ locals, setHeaders }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const enabled = enabledLocales();
	return {
		formKey: crypto.randomUUID(),
		defaultDays: EXPIRY_DAYS_DEFAULT,
		// Con un solo idioma no hay nada que elegir: el selector no se pinta.
		locales: enabled.length > 1 ? enabled : []
	};
};

export const actions: Actions = {
	revisar: async ({ locals, request }) => {
		adminOrThrow(locals);
		const values = invitationFormValues(await request.formData());
		const parsed = parseInvitationForm(values);
		if (!parsed.ok) return fail(400, { values, errors: parsed.errors });
		const composition = getComposition();
		const check = composition.accounts.invitations.check(parsed.data.email);
		if (check.status !== 'free') return fail(400, { values, errors: {}, conflict: check });
		const creditsPerEur = Number(getSetting(composition.apps, 'credits_per_eur_purchase'));
		return {
			values,
			errors: {},
			preview: {
				...parsed.data,
				eurCents:
					Number.isFinite(creditsPerEur) && creditsPerEur > 0
						? eurCentsOfCredits(parsed.data.credits, creditsPerEur)
						: null,
				disposable: check.disposable,
				sharedNormalized: check.sharedNormalized
			}
		};
	},
	enviar: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		const values = invitationFormValues(form);
		const formKey = form.get('clave');
		if (!isConfirmed(form) || typeof formKey !== 'string' || !KEY_PATTERN.test(formKey))
			return fail(400, { values, errors: {}, formError: 'VALIDATION_ERROR' });
		const parsed = parseInvitationForm(values);
		if (!parsed.ok) return fail(400, { values, errors: parsed.errors });
		let target: string;
		try {
			const outcome = await getComposition().accounts.invitations.create({
				adminId: admin.id,
				formKey,
				...parsed.data
			});
			if (outcome.status === 'account_exists' || outcome.status === 'pending_exists')
				return fail(400, { values, errors: {}, conflict: outcome });
			const notice =
				outcome.status === 'repeated' ? '' : outcome.sent ? '?aviso=sent' : '?aviso=send_failed';
			target = `${resolve('/admin/usuarios/invitaciones')}/${encodeURIComponent(outcome.id)}${notice}`;
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, target);
	}
};
