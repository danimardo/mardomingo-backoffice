// Flujos públicos sin JavaScript (T360; UX-16; constitución «Mejora progresiva»). Las páginas se leen y sus formularios se envían
// sin JavaScript. El captcha del registro es la única excepción permitida: sin él, el registro se rechaza y lo dice.
import { expect, test } from './fixtures';
import { PANEL_E2E_EMAIL, PANEL_E2E_PASSWORD, WEBKIT_SECURE_COOKIE_SKIP } from './constants';

// Referencias (T360, decisión 2026-10-26): las pruebas sin JavaScript de compra (crítico 10), aceptación legal (crítico 7) y
// filtro de administración por GET se ejecutan en sus specs, porque dependen de su orden y de sus cuentas:
// `e2e/purchase.spec.ts` (compra), `e2e/legal-critico7.spec.ts` (aceptación legal) y `e2e/admin-contenido.spec.ts` (filtro).
test.use({ javaScriptEnabled: false });
test.use({ guardAllow: [/requestfailed: .*\(csp\)|status of 400|status of 401/] });

for (const route of ['/', '/precios', '/terminos', '/privacidad', '/cookies']) {
	test(`@critical @UX-16 ${route} se lee sin JavaScript`, async ({ page }) => {
		await page.goto(route);
		await expect(page.locator('h1').first()).toBeVisible();
	});
}

test('@critical el login sin JavaScript muestra su formulario y rechaza credenciales inválidas', async ({
	page
}) => {
	await page.goto('/login');
	await page.getByLabel('Email').fill('no-existe@ejemplo.es');
	await page.getByLabel('Contraseña', { exact: true }).fill('contraseña-incorrecta-123');
	await page.getByRole('button', { name: 'Entrar' }).click();

	await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
	await expect(page.locator('form').first()).toBeVisible();
});

test('@critical el registro sin JavaScript no crea la cuenta sin captcha y lo dice', async ({
	page
}) => {
	await page.goto('/registro');
	await page.getByLabel('Email').fill('nueva.persona@ejemplo.es');
	await page.getByLabel('Contraseña', { exact: true }).fill('contraseña-segura-123');
	await page.getByRole('button', { name: 'Crear cuenta' }).click();

	await expect(page.getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();
});

// Sesión sin JavaScript (T360; UX-16). Login válido, datos fiscales con error, filtros por GET, selector de tema
// y filtro de administración. La cuenta del panel se entra por el formulario de login en cada prueba: sin JavaScript no hay otra vía.
async function signInPanelWithoutJs(page: import('@playwright/test').Page): Promise<void> {
	await page.goto('/login');
	await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
	await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await page.waitForURL(/\/panel$/);
}

test('@UX-16 [UXEF FORM-005] el login sin JavaScript conserva el email y vacía la contraseña tras un fallo', async ({
	page
}) => {
	await page.goto('/login');
	await page.getByLabel('Email').fill('no-existe@ejemplo.es');
	await page.getByLabel('Contraseña', { exact: true }).fill('contraseña-incorrecta-123');
	await page.getByRole('button', { name: 'Entrar' }).click();

	await expect(page.getByLabel('Email')).toHaveValue('no-existe@ejemplo.es');
	await expect(page.getByLabel('Contraseña', { exact: true })).toHaveValue('');
});

test('@UX-16 [UXEF FORM-005] el registro sin JavaScript conserva el email y las casillas marcadas tras un error', async ({
	page
}) => {
	await page.goto('/registro');
	await page.getByLabel('Email').fill('nueva.persona@ejemplo.es');
	await page.getByLabel('Contraseña', { exact: true }).fill('contraseña-segura-123');
	await page.locator('#acceptTerms').check();
	await page.getByRole('button', { name: 'Crear cuenta' }).click();

	await expect(page.getByLabel('Email')).toHaveValue('nueva.persona@ejemplo.es');
	await expect(page.locator('#acceptTerms')).toBeChecked();
	await expect(page.locator('#acceptPrivacy')).not.toBeChecked();
});

test.describe('panel sin JavaScript', () => {
	test('@critical @UX-16 el login válido sin JavaScript entra en el panel', async ({ page }) => {
		await signInPanelWithoutJs(page);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	});

	test('@UX-16 los datos fiscales con un NIF no válido se rechazan sin JavaScript y conservan lo escrito', async ({
		page
	}) => {
		await signInPanelWithoutJs(page);
		await page.goto('/panel/perfil');
		await page.getByLabel('Nombre o razón social').fill('Persona Prueba');
		await page.getByLabel('NIF o CIF').fill('12345678A');
		await page.getByLabel('Dirección').fill('Calle Mayor 1');
		await page.getByLabel('Código postal').fill('28001');
		await page.getByLabel('Ciudad').fill('Madrid');
		await page.getByRole('button', { name: 'Guardar datos de facturación' }).click();

		await expect(page).toHaveURL(/\/panel\/perfil/);
		await expect(
			page.getByText('El NIF, NIE, CIF o NIF-IVA no es válido. Revísalo.')
		).toBeVisible();
		await expect(page.getByLabel('NIF o CIF')).toHaveValue('12345678A');
	});

	test('@UX-16 el filtro de movimientos por GET conserva el orden elegido sin JavaScript', async ({
		page
	}) => {
		await signInPanelWithoutJs(page);
		await page.goto('/panel/movimientos');
		await page.locator('#filtro-orden').selectOption('desc');
		await page.getByRole('button', { name: 'Aplicar filtros' }).click();

		await expect(page).toHaveURL(/orden=desc/);
	});

	test('@critical @UX-16 el selector de tema sin JavaScript aplica el tema oscuro', async ({
		page,
		browserName
	}) => {
		test.skip(browserName === 'webkit', WEBKIT_SECURE_COOKIE_SKIP);
		await signInPanelWithoutJs(page);
		await page.goto('/panel');
		await page
			.locator('form[action="/preferencias?/tema"] button[name="theme"][value="dark"]')
			.first()
			.click();

		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	});
});
