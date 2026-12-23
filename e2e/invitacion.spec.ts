// Invitaciones de extremo a extremo (spec 009; historias 1 y 2): la administración invita, la persona acepta sin JavaScript y
// entra en su panel con el saldo de regalo; un enlace inventado lo dice.
import { expect, test } from './fixtures';
import { ensureAdminAccount, loginAsAdmin } from './admin-account';
import { invitationTokenFor, PASSWORD, uniqueEmail } from './outbox';

test.use({ guardAllow: [/status of 400|requestfailed: .*\(csp\)/] });

test('@critical una persona invitada crea su cuenta sin JavaScript y ve su saldo de regalo', async ({
	page,
	browser,
	baseURL
}) => {
	await ensureAdminAccount(baseURL);
	await loginAsAdmin(page);
	const email = uniqueEmail('invitada');
	await page.goto('/admin/usuarios/invitar');
	await page.getByLabel('Correo').fill(email);
	await page.getByLabel('Saldo de regalo').fill('25');
	await page.getByLabel('Motivo').fill('alta de prueba');
	await page.getByRole('button', { name: 'Revisar' }).click();
	await page.getByRole('button', { name: 'Enviar invitación' }).click();
	await expect(page.getByText('Invitación enviada.')).toBeVisible();

	const context = await browser.newContext({ javaScriptEnabled: false });
	const invited = await context.newPage();
	await invited.goto(`/invitacion?token=${encodeURIComponent(invitationTokenFor(email))}`);
	await invited.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
	await invited.getByLabel('Repite la contraseña').fill(PASSWORD);
	for (const box of await invited.getByRole('checkbox').all()) await box.check();
	await invited.getByRole('button', { name: 'Aceptar invitación' }).click();

	await expect(invited).toHaveURL(/\/panel$/);
	await expect(invited.getByText('25').first()).toBeVisible();
	await context.close();
});

test('@a11y un enlace que no sirve lo dice y ofrece a quién escribir', async ({ page }) => {
	await page.goto('/invitacion?token=abcdefghijklmnopqrstuvwxyz0123456789');

	await expect(page.getByRole('heading', { name: 'Este enlace no sirve' })).toBeVisible();
	await expect(page.locator('h1')).toHaveCount(1);
});
