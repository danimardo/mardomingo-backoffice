// Cambio de idioma desde el perfil (BE-FR-119; ID-FR-004, ID-FR-014): guarda en la cuenta y en la cookie, y no se ofrece
// mientras solo haya un idioma activo.
import { isActionFailure, isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryCookies } from '../../../../../tests/builders/request-event';
import { createFakeLogger } from '../../../../../tests/builders/fake-logger';

const saved: string[] = [];
let accepts = true;
vi.mock('$lib/server/composition.cache', () => ({
	getComposition: () => ({
		accounts: {
			setLocale: (_userId: string, locale: string) => {
				if (accepts) saved.push(locale);
				return accepts;
			}
		}
	})
}));

const { actions } = await import('./+page.server');

async function submit(locale: string) {
	const cookies = createInMemoryCookies();
	const body = new URLSearchParams({ locale });
	const event = {
		request: new Request('https://example.test/panel/perfil', { method: 'POST', body }),
		locals: {
			log: createFakeLogger(),
			user: { id: 'usr_1', email: 'a@ejemplo.es', emailVerified: true, banned: false, role: 'user' }
		},
		cookies
	};
	try {
		const result: unknown = await Reflect.apply(actions['guardarIdioma'] ?? Object, undefined, [
			event
		]);
		return { result, cookie: cookies.get('mm_locale') };
	} catch (thrown) {
		return { result: thrown, cookie: cookies.get('mm_locale') };
	}
}

describe('acción guardarIdioma', () => {
	it('guarda el idioma, escribe la cookie y redirige con aviso', async () => {
		accepts = true;
		const { result, cookie } = await submit('en');

		expect(isRedirect(result)).toBe(true);
		expect(saved).toEqual(['en']);
		expect(cookie).toBe('en');
	});

	it.each([
		['un idioma que no existe', 'xx', true],
		['un idioma que la cuenta no puede elegir', 'fr', false]
	])('con %s falla sin escribir la cookie', async (_, locale, admitted) => {
		accepts = admitted;
		const { result, cookie } = await submit(locale);

		expect(isActionFailure(result)).toBe(true);
		expect(cookie).toBeUndefined();
	});
});
