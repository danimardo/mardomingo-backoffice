// `/autorizar/<id>` (spec 003; contracts/api-v1.md 11.1; OA-FR-05, OA-FR-06, OA-FR-10, OA-FR-11). Sin sesión web va a entrar (o a
// registrarse, si la app lo pidió); con sesión, siempre pide confirmación: nunca se emite un código por mirar la página.
// «Permitir» y «Cancelar» son formularios normales **sin `use:enhance`**: la respuesta es una página intermedia con la
// dirección de retorno, porque la CSP (`form-action 'self'`) impide que el formulario redirija a `127.0.0.1` (ADR 0013).
// El código solo viaja en esa respuesta, que no se guarda en caché; nunca se registra. No se fija `Referrer-Policy: no-referrer`:
// con ella el navegador envía `Origin: null` en el POST y la comprobación de origen del sitio rechaza el formulario (403); basta
// la política del sitio (`strict-origin-when-cross-origin`), que hacia la app solo envía el origen, nunca la ruta ni el código.
import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { legalHrefOf } from '$lib/server/web/legal-page';
import { localeHintOf } from '$lib/server/web/locale';
import { clientIpOf } from '$lib/server/web/actions';
import type { Actions, PageServerLoad } from './$types';

type Locals = App.Locals;

function loginPath(id: string, view: { intent: 'login' | 'register'; appSlug: string }): string {
	if (view.intent === 'register')
		return `${resolve('/registro')}?app=${encodeURIComponent(view.appSlug)}`;
	return `${resolve('/login')}?redirectTo=${encodeURIComponent(resolve(`/autorizar/${id}`))}`;
}

function noStore(setHeaders: (headers: Record<string, string>) => void): void {
	setHeaders({ 'cache-control': 'private, no-store' });
}

// Las acciones no fijan cabeceras: tras ellas SvelteKit vuelve a ejecutar `load`, que ya pone `no-store`, y fijar la misma
// cabecera dos veces lanza un error 500.
export const load: PageServerLoad = ({ params, locals, setHeaders }) => {
	noStore(setHeaders);
	const accounts = getComposition().accounts;
	const view = accounts.authorizationOf(params.id, locals.locale);
	if (view === undefined) return { state: 'gone' as const };
	if (locals.user === null) redirect(303, loginPath(params.id, view));
	return {
		state: 'ready' as const,
		appName: view.appName,
		deviceName: view.deviceName,
		email: locals.user.email,
		pending: accounts.pendingDocumentsOf(locals.user.id).map((item) => ({
			kind: item.document,
			version: item.version,
			url: legalHrefOf(item.document) ?? ''
		}))
	};
};

/** Dirección de entrada con el retorno a esta confirmación. */
function loginTarget(id: string): string {
	return `${resolve('/login')}?redirectTo=${encodeURIComponent(resolve(`/autorizar/${id}`))}`;
}

/** Usuario de la sesión web o redirección a entrar: las dos acciones exigen sesión (OA-FR-05). */
function sessionUserOrLogin(locals: Locals, id: string) {
	if (locals.user === null) {
		const target = loginTarget(id);
		redirect(303, target);
	}
	return locals.user;
}

export const actions: Actions = {
	permitir: async (event) => {
		const { params, locals, request, getClientAddress } = event;
		const user = sessionUserOrLogin(locals, params.id);
		const accounts = getComposition().accounts;
		const view = accounts.authorizationOf(params.id, locals.locale);
		const form = await request.formData();
		const result = accounts.approveAuthorization({
			requestId: params.id,
			userId: user.id,
			acceptedTerms: form.get('acceptTerms') !== null,
			remoteIp: clientIpOf(getClientAddress),
			localeHint: localeHintOf(event),
			shownIn: locals.locale
		});
		switch (result.kind) {
			case 'approved':
				return {
					handoff: { href: result.redirectTo, appName: view?.appName ?? '', denied: false }
				};
			case 'terms_required':
				return fail(400, { formError: 'TERMS_ACCEPTANCE_REQUIRED' });
			case 'rejected':
				return fail(403, { formError: result.reason });
			case 'gone':
				return fail(410, { formError: 'GONE' });
		}
	},
	cancelar: ({ params, locals }) => {
		sessionUserOrLogin(locals, params.id);
		const accounts = getComposition().accounts;
		const view = accounts.authorizationOf(params.id, locals.locale);
		const result = accounts.denyAuthorization(params.id);
		if (result.kind === 'gone') return fail(410, { formError: 'GONE' });
		return { handoff: { href: result.redirectTo, appName: view?.appName ?? '', denied: true } };
	}
};
