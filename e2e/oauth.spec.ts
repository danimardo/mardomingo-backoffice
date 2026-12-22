// Login de apps de escritorio por el navegador (spec 003; T020, T023, T040; OA-FR-01 a OA-FR-11; SC-001, SC-002). El «cliente de
// escritorio» lo simula `tests/builders/desktop-client.ts`: servidor en `127.0.0.1:<puerto libre>` que recibe la redirección y
// canje en `POST /api/v1/auth/token` (host de la API: `127.0.0.1`). La cuenta es la del panel sembrada para el E2E.
import {
	authorizeParams,
	listenLoopback,
	newPkce,
	type LoopbackServer
} from '../tests/builders/desktop-client';
import { OAUTH_E2E_EMAIL, PANEL_E2E_PASSWORD } from './constants';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';
import { PASSWORD, registerAttempt, uniqueEmail, verificationTokenFor } from './outbox';

// La navegación a la redirección de bucle local es de otro origen a propósito (es el retorno a la app). Firefox, al abandonar la
// página, informa de la carga abortada de un módulo dinámico (la navegación ya está en curso): no es un fallo de la página.
test.use({
	guardAllow: [
		/externo: http:\/\/127\.0\.0\.1:\d+\/callback|__data\.json.*ERR_ABORTED|error loading dynamically imported module|JSHandle@object|requestfailed: .*NS_BINDING_ABORTED/
	]
});

function apiOrigin(baseURL: string | undefined): string {
	return (baseURL ?? 'http://localhost:7390').replace('localhost', '127.0.0.1');
}

let loopback: LoopbackServer | undefined;

test.afterEach(async () => {
	await loopback?.close();
	loopback = undefined;
});

function authorizeUrl(server: LoopbackServer, pkce: ReturnType<typeof newPkce>, state: string) {
	const params = authorizeParams(pkce, { redirect_uri: server.redirectUri, state });
	return `/autorizar?${new URLSearchParams(params).toString()}`;
}

async function signIn(page: import('@playwright/test').Page): Promise<void> {
	await page.getByLabel('Email').fill(OAUTH_E2E_EMAIL);
	await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

/** `error.code` del cuerpo de una respuesta de error de la API (formato 7.1). */
async function errorCodeOf(response: import('@playwright/test').APIResponse): Promise<unknown> {
	const body: unknown = await response.json();
	const error = isRecord(body) ? body.error : undefined;
	return isRecord(error) ? error.code : undefined;
}

/** «Permitir»: si hay documentos legales pendientes, la casilla de aceptación es obligatoria y se marca antes (OA-FR-05). */
async function allow(page: import('@playwright/test').Page): Promise<void> {
	const accept = page.getByLabel('He leído y acepto los documentos legales actualizados');
	if ((await accept.count()) > 0) await accept.check();
	await page.getByRole('button', { name: 'Permitir' }).click();
}

async function redeem(
	request: import('@playwright/test').APIRequestContext,
	baseURL: string | undefined,
	body: { code: string; verifier: string; redirectUri: string }
) {
	return request.post(`${apiOrigin(baseURL)}/api/v1/auth/token`, {
		headers: { 'x-app-id': 'secretario', 'x-app-version': '4.0.0', 'x-device-name': 'Equipo E2E' },
		data: {
			grant_type: 'authorization_code',
			code: body.code,
			code_verifier: body.verifier,
			redirect_uri: body.redirectUri
		}
	});
}

test.describe('con JavaScript', () => {
	test('@critical [BE-FR-98/CA2] [BE-FR-99/CA1] iniciar sesión desde la app: entrar, confirmar y canjear el código (SC-001)', async ({
		page,
		request,
		baseURL
	}) => {
		loopback = await listenLoopback();
		const pkce = newPkce();
		const state = 'estado-e2e-0123456789';

		await page.goto(authorizeUrl(loopback, pkce, state));
		await expect(page).toHaveURL(/\/login\?redirectTo=%2Fautorizar%2F/);
		await signIn(page);

		await expect(page).toHaveURL(/\/autorizar\/[A-Za-z0-9_-]{43}$/);
		await expect(
			page.getByRole('heading', { name: 'Permitir el acceso a Secretario AI' })
		).toBeVisible();
		// El nombre de equipo lo dice la app: se muestra, marcado como no verificado.
		await expect(page.getByText('sin verificar')).toContainText('Equipo Secretario A1B2');
		await expect(page.getByRole('button', { name: 'Permitir' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible();

		await allow(page);
		const received = await loopback.received();

		expect(received.state).toBe(state);
		expect(received.error).toBeNull();
		expect(received.code).toMatch(/^[A-Za-z0-9_-]{43}$/);

		const redeemed = await redeem(request, baseURL, {
			code: received.code ?? '',
			verifier: pkce.verifier,
			redirectUri: loopback.redirectUri
		});
		expect(redeemed.status()).toBe(200);
		const body: unknown = await redeemed.json();
		if (typeof body !== 'object' || body === null || !('token' in body))
			throw new Error('sin token');
		const me = await request.get(`${apiOrigin(baseURL)}/api/v1/me`, {
			headers: {
				'x-app-id': 'secretario',
				'x-app-version': '4.0.0',
				authorization: `Bearer ${String(body.token)}`
			}
		});
		expect(me.status()).toBe(200);

		// El código es de un solo uso: repetirlo falla y deja sin efecto la sesión que emitió.
		const replay = await redeem(request, baseURL, {
			code: received.code ?? '',
			verifier: pkce.verifier,
			redirectUri: loopback.redirectUri
		});
		expect(replay.status()).toBe(400);
		expect(await errorCodeOf(replay)).toBe('INVALID_GRANT');
		const meAfter = await request.get(`${apiOrigin(baseURL)}/api/v1/me`, {
			headers: {
				'x-app-id': 'secretario',
				'x-app-version': '4.0.0',
				authorization: `Bearer ${String(body.token)}`
			}
		});
		expect(meAfter.status()).toBe(401);
	});

	test('@critical «Cancelar» devuelve access_denied con el state y ningún código', async ({
		page
	}) => {
		loopback = await listenLoopback();
		const pkce = newPkce();
		await page.goto(authorizeUrl(loopback, pkce, 'estado-cancelar-0123456789'));
		await signIn(page);
		await page.getByRole('button', { name: 'Cancelar' }).click();

		const received = await loopback.received();
		expect(received).toEqual({
			code: null,
			state: 'estado-cancelar-0123456789',
			error: 'access_denied'
		});
	});

	test('un verificador distinto invalida el código: ni el verificador correcto lo recupera', async ({
		page,
		request,
		baseURL
	}) => {
		loopback = await listenLoopback();
		const pkce = newPkce();
		await page.goto(authorizeUrl(loopback, pkce, 'estado-ataque-0123456789'));
		await signIn(page);
		await allow(page);
		const received = await loopback.received();

		const wrong = await redeem(request, baseURL, {
			code: received.code ?? '',
			verifier: newPkce().verifier,
			redirectUri: loopback.redirectUri
		});
		expect(wrong.status()).toBe(400);
		const right = await redeem(request, baseURL, {
			code: received.code ?? '',
			verifier: pkce.verifier,
			redirectUri: loopback.redirectUri
		});
		expect(right.status()).toBe(400);
	});

	test('una petición con un retorno que no es de bucle local muestra el error y no redirige', async ({
		page
	}) => {
		const pkce = newPkce();
		const params = authorizeParams(pkce, { redirect_uri: 'https://evil.example/callback' });
		const response = await page.goto(`/autorizar?${new URLSearchParams(params).toString()}`);

		expect(response?.status()).toBe(200);
		await expect(
			page.getByRole('heading', { name: 'No se puede iniciar sesión desde la app' })
		).toBeVisible();
		expect(page.url()).toContain('/autorizar?');
	});

	test('una autorización desconocida o caducada lo dice y no emite nada', async ({ page }) => {
		await page.goto(`/autorizar/${'A'.repeat(43)}`);
		await expect(
			page.getByRole('heading', { name: 'Esta autorización ha caducado' })
		).toBeVisible();
		await expect(page.getByText('Vuelve a la app y pulsa Iniciar sesión.')).toBeVisible();
	});
});

test.describe('sin JavaScript', () => {
	test.use({
		javaScriptEnabled: false,
		// Sin JavaScript, el navegador cancela la precarga de los módulos y la CSP lo reporta (igual que en `no-js.spec.ts`).
		guardAllow: [/externo: http:\/\/127\.0\.0\.1:\d+\/callback|requestfailed: .*\(csp\)/]
	});

	test('@critical el flujo completo funciona sin JavaScript y la página intermedia vuelve a la app', async ({
		page,
		request,
		baseURL
	}) => {
		loopback = await listenLoopback();
		const pkce = newPkce();
		const state = 'estado-sin-js-0123456789';

		await page.goto(authorizeUrl(loopback, pkce, state));
		await signIn(page);
		await expect(page).toHaveURL(/\/autorizar\/[A-Za-z0-9_-]{43}$/);
		await allow(page);

		const received = await loopback.received();
		expect(received.state).toBe(state);
		const redeemed = await redeem(request, baseURL, {
			code: received.code ?? '',
			verifier: pkce.verifier,
			redirectUri: loopback.redirectUri
		});
		expect(redeemed.status()).toBe(200);
	});
});

test('@critical [BE-FR-98/CA3] crear cuenta desde la app: registro, verificación del email y canje (SC-002)', async ({
	page,
	request,
	baseURL
}) => {
	test.setTimeout(60_000);
	loopback = await listenLoopback();
	const origin = new URL(baseURL ?? 'http://localhost:7390').origin;
	const email = uniqueEmail('desde-la-app');
	const pkce = newPkce();
	const params = authorizeParams(pkce, {
		redirect_uri: loopback.redirectUri,
		state: 'estado-registro-0123456789',
		intent: 'register'
	});

	// Sin sesión y con intención de registro, la confirmación lleva al registro con la marca de la app (BE-FR-64).
	await page.goto(`/autorizar?${new URLSearchParams(params).toString()}`);
	await expect(page).toHaveURL(/\/registro\?app=secretario$/);
	await expect(page.getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();

	// El captcha lo resuelve el simulador: el alta va por la acción con su Origin, como en `verificacion.spec.ts`.
	const body = await registerAttempt(request, origin, email);
	expect(body).toContain(email);
	await page.goto(`/verificar?token=${encodeURIComponent(verificationTokenFor(email))}`);
	await page.getByRole('button', { name: 'Confirmar mi email' }).click();
	await page.mouse.move(0, 0);
	await expect(page).toHaveURL(/\/panel\/bienvenida$/);
	await page.waitForLoadState('networkidle');

	// La verificación no reanuda la solicitud anterior (D-14): la app abre una nueva y, con sesión web, solo confirma.
	const second = authorizeParams(pkce, {
		redirect_uri: loopback.redirectUri,
		state: 'estado-registro-segunda-01'
	});
	await page.goto(`/autorizar?${new URLSearchParams(second).toString()}`);
	await expect(page).toHaveURL(/\/autorizar\/[A-Za-z0-9_-]{43}$/);
	await allow(page);
	const received = await loopback.received();

	const redeemed = await redeem(request, baseURL, {
		code: received.code ?? '',
		verifier: pkce.verifier,
		redirectUri: loopback.redirectUri
	});
	expect(redeemed.status()).toBe(200);
	const issued: unknown = await redeemed.json();
	const user = isRecord(issued) ? issued.user : undefined;
	expect(isRecord(user) ? user.email : undefined).toBe(email);
	expect(PASSWORD.length).toBeGreaterThan(0);
});

// Accesibilidad y apariencia de las páginas nuevas (T028; UXEF ACCESSIBILITY; principio XIII): confirmación, página intermedia
// de retorno y rechazo, en ambos temas, a 320 px, con movimiento reducido y con colores forzados. La página intermedia se
// mantiene en pantalla respondiendo 204 a la navegación de retorno hacia la app (el navegador se queda donde está) (el «cliente» no necesita escuchar).
test.describe('accesibilidad de /autorizar', () => {
	// Cuatro auditorías por prueba: en WebKit y Firefox superan los 30 s por defecto.
	test.setTimeout(120_000);
	test.use({
		guardAllow: [
			/externo: http:\/\/127\.0\.0\.1:\d+\/callback|requestfailed: http:\/\/127\.0\.0\.1:\d+\/callback|requestfailed: .*NS_BINDING_ABORTED|__data\.json.*ERR_ABORTED|JSHandle@object|error loading dynamically imported module/
		]
	});

	const modes = [
		{ name: 'claro', media: { colorScheme: 'light' as const } },
		{ name: 'oscuro', media: { colorScheme: 'dark' as const } },
		{
			name: 'movimiento reducido',
			media: { colorScheme: 'light' as const, reducedMotion: 'reduce' as const }
		},
		{
			name: 'colores forzados',
			media: { colorScheme: 'light' as const, forcedColors: 'active' as const }
		}
	];

	for (const mode of modes) {
		test(`@a11y confirmación, retorno y rechazo sin violaciones (${mode.name})`, async ({
			page
		}, testInfo) => {
			await page.emulateMedia(mode.media);
			await page.route(/^http:\/\/127\.0\.0\.1:\d+\/callback/, (route) =>
				route.fulfill({ status: 204 })
			);
			const pkce = newPkce();
			const params = authorizeParams(pkce, {
				redirect_uri: 'http://127.0.0.1:49731/callback',
				state: 'estado-a11y-0123456789'
			});

			// Rechazo: un retorno que no es de bucle local.
			await page.goto(
				`/autorizar?${new URLSearchParams({ ...params, redirect_uri: 'https://evil.example/cb' }).toString()}`
			);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			await checkAccessibility(page, testInfo);

			// Confirmación (con la casilla legal si procede, que es parte de la página).
			await page.goto(`/autorizar?${new URLSearchParams(params).toString()}`);
			await signIn(page);
			await expect(page.getByRole('button', { name: 'Permitir' })).toBeVisible();
			await expect(page.getByRole('button', { name: 'Cancelar' })).toBeVisible();
			// 004 (T062): los permisos son una lista con viñetas, una por línea, no la fila de enlaces de la tarjeta de acceso.
			await expect(page.locator('ul.grants')).toHaveCSS('display', 'block');
			await checkAccessibility(page, testInfo);
			// A 320 px no hay desplazamiento horizontal (WCAG 1.4.10).
			await page.setViewportSize({ width: 320, height: 640 });
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth > document.documentElement.clientWidth
			);
			expect(overflow).toBe(false);
			await page.setViewportSize({ width: 1280, height: 720 });

			// Página intermedia de retorno.
			await allow(page);
			await expect(page.getByTestId('oauth-return')).toBeVisible();
			await checkAccessibility(page, testInfo);
		});
	}
});
