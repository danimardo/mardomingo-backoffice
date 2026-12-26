// Idiomas de la web (spec 007, T056 y T062; historias 1 a 3): el idioma del navegador, las direcciones con
// prefijo, el selector con y sin JavaScript, un alta y una compra sin ver español (SC-002) y todas las pantallas no
// administrativas a 320 px en cada idioma, sin desbordes ni violaciones de accesibilidad.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';
import { registerAttempt, uniqueEmail, verificationTokenFor } from './outbox';

test.use({ guardAllow: [/__data\.json.*ERR_ABORTED/] });

/** Palabras que solo aparecen si queda texto de la interfaz en español. */
const SPANISH =
	/(Iniciar sesión|Crear cuenta|Tu cuenta|Tu saldo|Comprar créditos|Movimientos|Contraseña|Términos de uso|Preguntas frecuentes|Cerrar)/;

/** Idiomas con prefijo que se recorren a 320 px (SC-004), además del español, que cubren las demás specs. */
const LANGUAGES = [
	{ lang: 'en', browser: 'en-US' },
	{ lang: 'fr', browser: 'fr-FR' },
	{ lang: 'de', browser: 'de-DE' },
	{ lang: 'it', browser: 'it-IT' },
	{ lang: 'pt', browser: 'pt-PT' },
	{ lang: 'hi', browser: 'hi-IN' }
] as const;

const publicPathsOf = (lang: string): string[] => [
	`/${lang}`,
	`/${lang}/precios`,
	`/${lang}/apps/secretario`,
	`/${lang}/terminos`,
	`/${lang}/privacidad`,
	`/${lang}/cookies`,
	`/${lang}/uso-aceptable`,
	'/login',
	'/registro',
	'/recuperar',
	'/verificar/reenviar',
	'/preferencias'
];

const PANEL_PATHS = [
	'/panel',
	'/panel/comprar',
	'/panel/comprar?paquete=pck_seed_5eur',
	'/panel/movimientos',
	'/panel/consumo',
	'/panel/sesiones',
	'/panel/apps',
	'/panel/facturas',
	'/panel/perfil',
	'/panel/perfil/borrar'
];

async function expectNarrowAndAccessible(
	page: Page,
	lang: string,
	path: string,
	testInfo: Parameters<typeof checkAccessibility>[1]
): Promise<void> {
	await page.goto(path);
	await expect(page.locator('html')).toHaveAttribute('lang', lang);
	const width = await page.evaluate(() => document.documentElement.scrollWidth);
	expect.soft(width, `${path} se desborda a 320 px en ${lang}`).toBeLessThanOrEqual(320);
	await checkAccessibility(page, testInfo);
}

for (const [browser, header] of [
	['en-US', 'en-US,en;q=0.9'],
	['ja-JP', 'ja-JP,ja;q=0.9']
] as const) {
	test.describe(`navegador en ${browser}`, () => {
		test.use({ locale: browser, extraHTTPHeaders: { 'accept-language': header } });

		test(`@critical la portada llega en inglés a ${browser}`, async ({ page }) => {
			await page.goto('/');

			await expect(page).toHaveURL(/\/en$/);
			await expect(page.locator('html')).toHaveAttribute('lang', 'en');
			await expect(
				page.getByRole('contentinfo').getByRole('link', { name: 'Terms of use' })
			).toBeVisible();
			await expect(page.locator('body')).not.toContainText(SPANISH);
		});
	});
}

test.describe('navegador con catalán, español e inglés', () => {
	test('ve la web en español, el primer idioma admitido de su lista', async ({ page }) => {
		// Chromium compone la cabecera a partir de un solo `locale`: la lista se pone en cada petición.
		await page.route('**/*', (route) =>
			route.continue({
				headers: { ...route.request().headers(), 'accept-language': 'ca,es;q=0.9,en;q=0.8' }
			})
		);
		await page.goto('/precios');

		await expect(page).toHaveURL(/\/precios$/);
		await expect(page.locator('html')).toHaveAttribute('lang', 'es');
		await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
	});
});

for (const javaScriptEnabled of [true, false]) {
	test.describe(`selector ${javaScriptEnabled ? 'con' : 'sin'} JavaScript`, () => {
		test.use({
			javaScriptEnabled,
			// Una sola expresión: Playwright lee un par de elementos como `[valor, opciones]`.
			guardAllow: [/__data\.json.*ERR_ABORTED|requestfailed: .*\(csp\)/]
		});

		test('@critical cambia el idioma de la página pública y se recuerda', async ({ page }) => {
			await page.goto('/precios');
			const menu = page.getByRole('contentinfo').locator('details');
			await menu.locator('summary').click();
			await expect(
				page.getByText('Al cambiar de idioma se vacían los formularios de esta página.')
			).toBeVisible();
			await menu.getByRole('button', { name: 'English' }).click();

			await expect(page).toHaveURL(/\/en\/precios$/);
			await expect(page.locator('html')).toHaveAttribute('lang', 'en');
			// Otro día, en la dirección sin prefijo: la elección manda sobre el navegador, que pide español.
			await page.goto('/');
			await expect(page).toHaveURL(/\/en$/);
			await page.goto('/login');
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');

			const again = page.getByRole('contentinfo').locator('details');
			await again.locator('summary').click();
			await again.getByRole('button', { name: 'Español' }).click();
			await expect(page).toHaveURL(/\/login$/);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Iniciar sesión');
		});
	});
}

test.describe('alta y compra en inglés', () => {
	test.use({ locale: 'en-US', extraHTTPHeaders: { 'accept-language': 'en-US,en;q=0.9' } });

	test('@critical registro, correo de verificación y compra sin ver español', async ({
		page,
		request,
		baseURL
	}) => {
		const email = uniqueEmail('english');
		const origin = new URL(baseURL ?? 'http://localhost:7390').origin;
		await registerAttempt(request, origin, email);
		const token = verificationTokenFor(email);

		const mails = readdirSync('.outbox')
			.filter((name) => name.endsWith('.json'))
			.map((name) => readFileSync(join('.outbox', name), 'utf8'))
			.filter((text) => text.includes(email));
		expect(mails.join('\n')).toContain('Confirm your email');
		expect(mails.join('\n')).not.toMatch(/Confirma tu email|Si el botón no funciona/);

		await page.goto(`/verificar?token=${encodeURIComponent(token)}`);
		await expect(page.locator('body')).not.toContainText(SPANISH);
		await page.getByRole('button', { name: 'Confirm my email' }).click();
		await page.mouse.move(0, 0);
		await expect(page).toHaveURL(/\/panel\/bienvenida$/);
		await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();
		await expect(page.locator('body')).not.toContainText(SPANISH);

		await page.goto('/panel/comprar?paquete=pck_seed_5eur');
		await expect(page.locator('body')).not.toContainText(SPANISH);
		await page.getByRole('checkbox', { name: /right of withdrawal/ }).check();
		await page.getByRole('button', { name: /^Buy .* of credits$/ }).click();
		await expect(page.getByRole('heading', { name: 'Purchase result' })).toBeVisible();
		await expect(page.locator('body')).not.toContainText(SPANISH);
		await page.waitForLoadState('networkidle');
	});
});

/** Ficheros devanagari que pide la página (ID-FR-025). */
function devanagariRequestsOf(page: Page): string[] {
	const requested: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('devanagari')) requested.push(request.url());
	});
	return requested;
}

test('en español no se descarga la fuente devanagari', async ({ page }) => {
	const requested = devanagariRequestsOf(page);
	for (const path of ['/', '/precios', '/login']) {
		await page.goto(path);
		await page.evaluate(() => document.fonts.ready);
	}
	// El nombre «हिन्दी» del selector usa la fuente del sistema.
	await page.getByRole('contentinfo').locator('details summary').click();
	await expect(page.getByRole('button', { name: 'हिन्दी' })).toBeVisible();
	await page.evaluate(() => document.fonts.ready);

	expect(requested).toEqual([]);
});

test.describe('hindi', () => {
	test.use({ locale: 'hi-IN', extraHTTPHeaders: { 'accept-language': 'hi-IN' } });

	test('usa la fuente devanagari propia y las cifras agrupadas como en la India', async ({
		page
	}) => {
		const requested = devanagariRequestsOf(page);
		await page.goto('/hi/precios');
		await page.evaluate(() => document.fonts.ready);

		await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
		expect(requested.length).toBeGreaterThan(0);
		// Con cinco cifras la agrupación india coincide con la occidental; se comprueba la etiqueta con una de seis.
		expect(await page.evaluate(() => new Intl.NumberFormat('hi-IN').format(123456))).toBe(
			'1,23,456'
		);
		await expect(page.locator('main')).toContainText('27,500');
	});
});

// El inglés recorre los dos temas; en los demás cambia el texto, no el color: basta uno.
const RUNS = LANGUAGES.flatMap((language) =>
	(language.lang === 'en' ? (['light', 'dark'] as const) : (['light'] as const)).map(
		(colorScheme) => ({ ...language, colorScheme })
	)
);

for (const { lang, browser, colorScheme } of RUNS) {
	test.describe(`${lang} a 320 px, tema ${colorScheme}`, () => {
		test.use({
			locale: browser,
			colorScheme,
			viewport: { width: 320, height: 800 },
			extraHTTPHeaders: { 'accept-language': browser }
		});

		test('@a11y las páginas públicas y de acceso caben y son accesibles', async ({
			page
		}, testInfo) => {
			test.slow();
			for (const path of publicPathsOf(lang))
				await expectNarrowAndAccessible(page, lang, path, testInfo);
			const menu = page.getByRole('contentinfo').locator('details');
			await menu.locator('summary').click();
			await expect(menu.getByRole('button', { name: 'English' })).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
				320
			);
			await checkAccessibility(page, testInfo);
		});
	});

	test.describe(`panel en ${lang} a 320 px, tema ${colorScheme}`, () => {
		test.use({
			storageState: 'e2e/.auth/user.json',
			colorScheme,
			viewport: { width: 320, height: 800 }
		});

		test('@a11y las pantallas del panel caben y son accesibles', async ({
			page,
			context,
			baseURL
		}, testInfo) => {
			test.slow();
			// Con la elección guardada en el navegador: no se toca el idioma de la cuenta, que comparten otras pruebas.
			await context.addCookies([
				{ name: 'mm_locale', value: lang, url: baseURL ?? 'http://localhost:7390' }
			]);
			for (const path of PANEL_PATHS) await expectNarrowAndAccessible(page, lang, path, testInfo);
		});
	});
}
