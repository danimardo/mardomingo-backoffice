// W16 · `/preferencias` (contracts/web-routes.md; UX-TEMA; DS-03). Una acción con POST-redirect-GET: el tema se guarda
// en una cookie técnica `Path=/` que el servidor lee en la siguiente petición.
import { fail, redirect, type Cookies } from '@sveltejs/kit';
import * as z from 'zod';
import { getComposition } from '$lib/server/composition.cache';
import { CURRENCIES } from '$lib/server/features/pricing';
import { parseForm } from '$lib/server/forms';
import { writeCurrencyCookie } from '$lib/server/web/currency';
import { enabledLocales, languageTargetOf, writeLocaleCookie } from '$lib/server/web/locale';
import { LOCALES } from '$lib/shared/locale';
import { THEME_COOKIE, safeInternalPath, themeSchema } from '$lib/appearance/preferences';
import type { Actions, PageServerLoad } from './$types';

const languageForm = z.strictObject({
	locale: z.enum(LOCALES),
	redirectTo: z.string().optional()
});

const currencyForm = z.strictObject({
	currency: z.enum(['auto', 'none', ...CURRENCIES]),
	redirectTo: z.string().optional()
});

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const themeForm = z.strictObject({
	theme: themeSchema,
	redirectTo: z.string().optional()
});

export const load: PageServerLoad = ({ locals, url }) => ({
	appearance: locals.appearance,
	// Sin `redirectTo` en la query, vuelve a esta misma página tras guardar (no a la portada).
	redirectTo: safeInternalPath(url.searchParams.get('redirectTo') ?? url.pathname)
});

export const actions: Actions = {
	tema: async ({ request, cookies }) => {
		const parsed = parseForm(themeForm, await request.formData());
		if (!parsed.ok) return parsed.failure;

		writeCookie(cookies, THEME_COOKIE, parsed.data.theme === 'system' ? null : parsed.data.theme);
		redirect(303, safeInternalPath(parsed.data.redirectTo));
	},
	idioma: async ({ request, cookies, locals }) => {
		const parsed = parseForm(languageForm, await request.formData());
		if (!parsed.ok) return parsed.failure;

		const { locale, redirectTo } = parsed.data;
		if (!enabledLocales().includes(locale))
			return fail(400, { errors: { locale: 'validation_invalid' }, values: {} });
		writeLocaleCookie(cookies, locale);
		// Con sesión, también es el idioma de sus correos (BE-FR-119).
		if (locals.user !== null) getComposition().accounts.setLocale(locals.user.id, locale);
		const target = languageTargetOf(redirectTo, locale);
		redirect(303, target);
	},
	moneda: async ({ request, cookies, locals }) => {
		const parsed = parseForm(currencyForm, await request.formData());
		if (!parsed.ok) return parsed.failure;

		const choice = parsed.data.currency === 'auto' ? null : parsed.data.currency;
		writeCurrencyCookie(cookies, choice);
		if (locals.user !== null) getComposition().accounts.setCurrency(locals.user.id, choice);
		redirect(303, safeInternalPath(parsed.data.redirectTo));
	}
};

/** `null` borra la cookie: vuelve el valor por defecto (sistema). */
function writeCookie(cookies: Cookies, name: string, value: string | null): void {
	if (value === null) {
		cookies.delete(name, { path: '/' });
		return;
	}
	cookies.set(name, value, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: true,
		maxAge: ONE_YEAR_SECONDS
	});
}
