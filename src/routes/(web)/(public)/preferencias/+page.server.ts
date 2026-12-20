// W16 · `/preferencias` (contracts/web-routes.md; UX-TEMA; DS-03). Una acción con POST-redirect-GET: el tema se guarda
// en una cookie técnica `Path=/` que el servidor lee en la siguiente petición.
import { redirect, type Cookies } from '@sveltejs/kit';
import * as z from 'zod';
import { parseForm } from '$lib/server/forms';
import { THEME_COOKIE, safeInternalPath, themeSchema } from '$lib/appearance/preferences';
import type { Actions, PageServerLoad } from './$types';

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
