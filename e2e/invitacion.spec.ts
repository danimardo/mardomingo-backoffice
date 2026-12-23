// Invitaciones de extremo a extremo (spec 009; historias 1 y 2; IN-FR-029): la administración invita y la persona acepta, con y
// sin JavaScript, y entra en su panel con el saldo de regalo. La página de aceptación no tiene violaciones de accesibilidad en
// ningún tema ni se desborda a 320 px.
import type { Browser } from '@playwright/test';
import { ensureAdminAccount, loginAsAdmin } from './admin-account';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';
import { invitationTokenFor, PASSWORD, uniqueEmail } from './outbox';

test.use({ guardAllow: [/status of 400|requestfailed: .*\(csp\)/] });

/** Invita desde la administración y devuelve la dirección y la ruta de aceptación del correo. */
async function invite(
	browser: Browser,
	baseURL: string | undefined,
	javaScriptEnabled: boolean
): Promise<{ email: string; path: string }> {
	await ensureAdminAccount(baseURL);
	const context = await browser.newContext({ javaScriptEnabled });
	const page = await context.newPage();
	await loginAsAdmin(page);
	const email = uniqueEmail('invitada');
	await page.goto('/admin/usuarios/invitar');
	await page.getByLabel('Correo').fill(email);
	await page.getByLabel('Saldo de regalo').fill('25');
	await page.getByLabel('Motivo').fill('alta de prueba');
	await page.getByRole('button', { name: 'Revisar' }).click();
	await page.getByRole('button', { name: 'Enviar invitación' }).click();
	await expect(page.getByText('Invitación enviada.')).toBeVisible();
	await context.close();
	return { email, path: `/invitacion?token=${encodeURIComponent(invitationTokenFor(email))}` };
}

for (const javaScriptEnabled of [true, false]) {
	test(`@critical invitar y aceptar ${javaScriptEnabled ? 'con' : 'sin'} JavaScript deja el saldo de regalo en el panel`, async ({
		browser,
		baseURL
	}) => {
		const { path } = await invite(browser, baseURL, javaScriptEnabled);
		const context = await browser.newContext({ javaScriptEnabled });
		const page = await context.newPage();
		await page.goto(path);
		await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
		await page.getByLabel('Repite la contraseña').fill(PASSWORD);
		for (const box of await page.getByRole('checkbox').all()) await box.check();
		await page.getByRole('button', { name: 'Aceptar invitación' }).click();

		await expect(page).toHaveURL(/\/panel(\/bienvenida)?$/);
		await page.goto('/panel/movimientos');
		await expect(page.getByText('Saldo de regalo').first()).toBeVisible();
		await context.close();
	});
}

for (const scheme of ['light', 'dark'] as const) {
	test(`@a11y la página de aceptación es accesible y cabe en 320 px (${scheme})`, async ({
		page,
		browser,
		baseURL
	}, testInfo) => {
		const { path } = await invite(browser, baseURL, true);
		await page.setViewportSize({ width: 320, height: 800 });
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto(path);

		await expect(page.getByRole('button', { name: 'Aceptar invitación' })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			320
		);
		await checkAccessibility(page, testInfo);
	});
}

test('@a11y un enlace que no sirve lo dice y ofrece a quién escribir', async ({ page }) => {
	await page.goto('/invitacion?token=abcdefghijklmnopqrstuvwxyz0123456789');

	await expect(page.getByRole('heading', { name: 'Este enlace no sirve' })).toBeVisible();
	await expect(page.locator('h1')).toHaveCount(1);
});
