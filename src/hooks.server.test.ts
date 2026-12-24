// C-30 (T422): un fallo al cargar la sesión responde con `X-Request-Id` y las cabeceras de seguridad; en la API, con el
// formato de error 7.1 (`INTERNAL_ERROR`) y un único registro (contracts/api-v1.md 1.x y 7.1).
import { isRedirect, redirect, type Handle, type RequestEvent } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Emitted {
	readonly event: string;
	readonly fields: Record<string, unknown>;
}

const emitted: Emitted[] = [];
const logger = {
	child: () => logger,
	emit: (event: string, fields: Record<string, unknown>) => {
		emitted.push({ event, fields });
	}
};
const composition = {
	logger,
	config: { PUBLIC_API_URL: 'https://example.test', PUBLIC_WEB_URL: 'https://example.test' },
	accounts: {
		readSession: () => Promise.reject(new Error('fallo al leer la sesión'))
	},
	db: {},
	clock: { now: () => new Date(0) }
};

vi.mock('$app/environment', () => ({ building: false, dev: false, browser: false }));
// `sequence` de SvelteKit necesita el almacén de peticiones del servidor; aquí basta una cadena equivalente.
vi.mock('@sveltejs/kit/hooks', () => ({
	sequence:
		(...handlers: Handle[]): Handle =>
		({ event, resolve }) => {
			const run = (index: number, current: RequestEvent): Response | Promise<Response> => {
				const handler = handlers[index];
				if (handler === undefined) return resolve(current);
				return handler({ event: current, resolve: (next) => run(index + 1, next) });
			};
			return run(0, event);
		}
}));
// La estrategia de Paraglide lee el idioma de la petición en curso: aquí, el último evento creado.
const current = vi.hoisted((): { event: object } => ({ event: { locals: {} } }));
vi.mock('$app/server', () => ({ getRequestEvent: () => current.event }));
// Un segundo idioma activo de mentira: los mensajes compilados siguen siendo solo los españoles.
vi.mock('$lib/paraglide/runtime.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/paraglide/runtime.js')>()),
	locales: ['es', 'en']
}));
vi.mock('$lib/server/composition.cache', () => ({
	getComposition: () => composition,
	setComposition: () => undefined
}));

const { handle } = await import('./hooks.server');

function eventOf(
	path: string,
	headers: Record<string, string>,
	method = 'GET'
): { locals: object } {
	const url = new URL(path, 'https://example.test');
	const event = {
		url,
		request: new Request(url, { method, headers }),
		route: { id: path },
		locals: {},
		cookies: { get: () => undefined },
		getClientAddress: () => '203.0.113.9',
		setHeaders: () => undefined,
		isDataRequest: false,
		isSubRequest: false,
		isRemoteRequest: false
	};
	current.event = event;
	return event;
}

// `RequestEvent` completo exige el `tracing` de SvelteKit (tipo `Span` de `@opentelemetry/api`, que no es dependencia): se
// invoca el `handle` sin aserciones y se comprueba que lo devuelto es una `Response`.
async function run(event: object): Promise<Response> {
	const resolve = () => Promise.resolve(new Response('no debe llegar', { status: 200 }));
	const result: unknown = await Reflect.apply(handle, undefined, [{ event, resolve }]);
	if (!(result instanceof Response)) throw new Error('handle no devolvió una Response');
	return result;
}

describe('[C-30] fallo de loadSession', () => {
	beforeEach(() => {
		emitted.length = 0;
	});

	it('en la API responde 500 INTERNAL_ERROR con X-Request-Id, cabeceras de seguridad y un solo registro', async () => {
		const event = eventOf('/api/v1/me', { authorization: 'Bearer abc' });
		const response = await run(event);

		expect(response.status).toBe(500);
		const body: unknown = await response.json();
		expect(body).toMatchObject({ error: { code: 'INTERNAL_ERROR' } });
		expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
		expect(response.headers.get('strict-transport-security')).not.toBeNull();
		expect(emitted.filter((item) => item.event === 'http.request.failed')).toHaveLength(1);
	});

	it('en la web responde 500 con X-Request-Id y las cabeceras de seguridad, registrado una vez', async () => {
		const event = eventOf('/panel', {});
		const response = await run(event);

		expect(response.status).toBe(500);
		expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
		expect(response.headers.get('x-content-type-options')).toBe('nosniff');
		expect(emitted.filter((item) => item.event === 'http.request.failed')).toHaveLength(1);
	});

	it('una redirección lanzada en un paso sigue propagándose y no se convierte en un 500', async () => {
		const readSession = composition.accounts.readSession;
		const target = new URL('/login', 'https://example.test').pathname;
		composition.accounts.readSession = async () => {
			await Promise.resolve();
			redirect(303, target);
		};
		try {
			await expect(run(eventOf('/panel', {}))).rejects.toSatisfy(isRedirect);
			expect(emitted.filter((item) => item.event === 'http.request.failed')).toHaveLength(0);
		} finally {
			composition.accounts.readSession = readSession;
		}
	});
});

// C-59 (T450; C-35): `stripInternalHeaders` quita la cabecera interna de la IP de toda petición entrante, antes que ningún otro
// paso. Ni la lectura de la sesión (Better Auth) ni la ruta la ven, aunque el cliente la envíe.
describe('[C-59] cabecera interna x-mm-client-ip', () => {
	const SPOOFED_IP = '203.0.113.9';

	async function headersSeenBy(path: string, headers: Record<string, string>) {
		const readSession = composition.accounts.readSession;
		let session: string | null | undefined;
		let route: string | null | undefined;
		Reflect.set(composition.accounts, 'readSession', (received: Headers) => {
			session = received.get('x-mm-client-ip');
			return Promise.resolve(null);
		});
		try {
			const resolve = (event: RequestEvent) => {
				route = event.request.headers.get('x-mm-client-ip');
				return Promise.resolve(new Response('ok', { status: 200 }));
			};
			const result: unknown = await Reflect.apply(handle, undefined, [
				{ event: eventOf(path, headers), resolve }
			]);
			if (!(result instanceof Response)) throw new Error('handle no devolvió una Response');
			return { status: result.status, session, route };
		} finally {
			composition.accounts.readSession = readSession;
		}
	}

	it('en la web, ni la sesión ni la ruta ven la cabecera enviada por el cliente', async () => {
		const seen = await headersSeenBy('/panel', {
			cookie: 'better-auth.session_token=abc',
			'x-mm-client-ip': SPOOFED_IP
		});

		expect(seen.status).toBe(200);
		expect(seen.session).toBeNull();
		expect(seen.route).toBeNull();
	});

	it('en la API, tampoco con un token Bearer', async () => {
		const seen = await headersSeenBy('/api/v1/health', {
			authorization: 'Bearer abc',
			'x-mm-client-ip': SPOOFED_IP
		});

		expect(seen.status).toBe(200);
		expect(seen.route).toBeNull();
	});
});

describe('[BE-FR-117] paso de idioma', () => {
	async function localsFor(path: string, headers: Record<string, string>): Promise<object> {
		const readSession = composition.accounts.readSession;
		Reflect.set(composition.accounts, 'readSession', () => Promise.resolve(null));
		try {
			const event = eventOf(path, headers);
			await run(event);
			return event.locals;
		} finally {
			composition.accounts.readSession = readSession;
		}
	}

	it('la administración es español aunque el navegador pida inglés', async () => {
		const locals = await localsFor('/admin/usuarios', { 'accept-language': 'en-US' });
		expect(locals).toMatchObject({ locale: 'es', formatTag: 'es-ES' });
	});

	it('[BE-FR-119] el idioma de la cuenta manda sobre el navegador', async () => {
		const readSession = composition.accounts.readSession;
		const db = composition.db;
		Reflect.set(composition.accounts, 'readSession', () =>
			Promise.resolve({
				user: { id: 'usr_1', email: 'a@ejemplo.es', emailVerified: true, locale: 'es' },
				session: { id: 'ses_1' }
			})
		);
		// La anotación de actividad no encuentra la cuenta y no escribe.
		Reflect.set(composition, 'db', {
			select: () => ({ from: () => ({ where: () => ({ get: () => undefined }) }) })
		});
		try {
			const event = eventOf('/panel', { 'accept-language': 'en-US' });
			await run(event);
			expect(event.locals).toMatchObject({ locale: 'es' });
		} finally {
			composition.accounts.readSession = readSession;
			composition.db = db;
		}
	});

	it('la web toma el navegador y su región para los formatos', async () => {
		const locals = await localsFor('/panel', { 'accept-language': 'en-US' });
		expect(locals).toMatchObject({ locale: 'en', formatTag: 'en-US' });
	});

	it('[BE-FR-120] la API sin indicación responde en español y con ella, en el idioma pedido', async () => {
		expect(await localsFor('/api/v1/health', {})).toMatchObject({ locale: 'es' });
		expect(await localsFor('/api/v1/health', { 'accept-language': 'en' })).toMatchObject({
			locale: 'en'
		});
	});

	it('un error anterior al paso de idioma sale con su idioma declarado', async () => {
		// Un rechazo de `originCheck`, anterior al paso de idioma, sale en el idioma que pide el navegador.
		const headers = { 'accept-language': 'en', 'content-type': 'text/plain' };
		const response = await run(eventOf('/panel', headers, 'POST'));
		expect(response.status).toBe(403);
		expect(await response.text()).toContain('<html lang="en">');
	});
});
