// `/invitacion?token=…` (spec 009; contracts/web-routes.md; IN-FR-014 a 019, 030). Abrir el enlace no consume nada. Con una
// sesión abierta pide cerrarla antes. La aceptación la decide `accounts`; esta ruta solo lee, valida y traduce. El enlace no
// se registra ni se devuelve en los datos de la página.
import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { REGISTER_CHECKBOXES, PASSWORD_MAX, PASSWORD_MIN } from '$lib/schemas/accounts/register';
import { AcceptInvitationSchema } from '$lib/schemas/accounts/invitation';
import { getComposition } from '$lib/server/composition.cache';
import { getSetting, supportEmail } from '$lib/server/features/apps';
import { currentVersions } from '$lib/server/features/legal';
import { parseForm } from '$lib/server/forms';
import { AppError } from '$lib/server/shared/errors';
import { clientIpOf, failureOf } from '$lib/server/web/actions';
import { legalHrefOf } from '$lib/server/web/legal-page';
import type { Actions, PageServerLoad } from './$types';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

/** El token de la URL si tiene forma de token; si no, cadena vacía (no abre ninguna invitación). */
function tokenOf(url: URL): string {
	const value = url.searchParams.get('token') ?? '';
	return TOKEN_PATTERN.test(value) ? value : '';
}

const pageOf = (token: string): string => `${resolve('/invitacion')}?token=${token}`;

export const load: PageServerLoad = ({ locals, url, setHeaders, getClientAddress }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const composition = getComposition();
	const base = {
		supportEmail: supportEmail(composition.apps),
		passwordRule: { min: PASSWORD_MIN, max: PASSWORD_MAX }
	};
	const token = tokenOf(url);
	if (locals.user !== null) return { ...base, view: 'session' as const, token };
	let offer;
	try {
		offer = composition.accounts.invitations.byToken(token, clientIpOf(getClientAddress));
	} catch (cause) {
		if (cause instanceof AppError && cause.code === 'RATE_LIMITED')
			return { ...base, view: 'rate_limited' as const, token };
		throw cause;
	}
	if (offer === null) return { ...base, view: 'invalid' as const, token };
	const versions = currentVersions(composition.legal, composition.clock.now(), [
		'terms',
		'privacy',
		'aup'
	]);
	const minAge = getSetting(composition.apps, 'min_age');
	return {
		...base,
		view: 'form' as const,
		token,
		offer,
		minAge: typeof minAge === 'number' ? minAge : 18,
		legal: [...versions.entries()].map(([kind, current]) => ({
			kind,
			version: current.version,
			url: legalHrefOf(kind) ?? ''
		}))
	};
};

export const actions: Actions = {
	aceptar: async ({ locals, url, request, getClientAddress }) => {
		const token = tokenOf(url);
		if (locals.user !== null) {
			const back = pageOf(token);
			redirect(303, back);
		}
		const parsed = parseForm(AcceptInvitationSchema, await request.formData(), {
			booleans: REGISTER_CHECKBOXES
		});
		if (!parsed.ok) return parsed.failure;

		let next: string;
		try {
			const outcome = await getComposition().accounts.invitations.accept({
				token,
				password: parsed.data.password,
				versions: {
					terms: parsed.data.versionTerms,
					privacy: parsed.data.versionPrivacy,
					aup: parsed.data.versionAup
				},
				ageDeclared: parsed.data.ageDeclaration,
				remoteIp: clientIpOf(getClientAddress),
				shownIn: locals.locale
			});
			if (outcome.status === 'invalid') return fail(400, { errors: {} });
			next = outcome.signedIn ? resolve('/panel') : resolve('/login');
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, next);
	},
	salir: async ({ url, request }) => {
		await getComposition().accounts.logout(request.headers);
		const back = pageOf(tokenOf(url));
		redirect(303, back);
	}
};
