// Equivalencia orientativa de moneda (spec 007, US4; BE-FR-122; T075): según la región del navegador, con el selector sin
// JavaScript, en la compra y en el saldo. Los tipos los siembra `e2e-seed` (USD 1,25, GBP 0,80, INR 100 y CHF de hace
// 8 días): ninguna prueba consulta el BCE.
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';

test.use({ guardAllow: [/__data\.json.*ERR_ABORTED/] });

/** Paquete sembrado de 5 €. */
const PACK = 'pck_seed_5eur';

const REGIONS = [
	{ browser: 'en-US', path: '/en/precios', approx: 'Approx. $6.25', currency: 'USD' },
	{ browser: 'en-IN', path: '/en/precios', approx: 'Approx. ₹500.00', currency: 'INR' },
	{ browser: 'en-GB', path: '/en/precios', approx: 'Approx. £4.00', currency: 'GBP' }
] as const;

for (const { browser, path, approx, currency } of REGIONS) {
	test.describe(`región de ${browser}`, () => {
		test.use({ locale: browser, extraHTTPHeaders: { 'accept-language': browser } });

		test(`@critical muestra el precio en euros y, aparte, la cifra en ${currency}`, async ({
			page
		}) => {
			await page.goto(path);

			const pack = page.locator('article.pack').first();
			await expect(pack).toContainText('€5.00');
			await expect(pack).toContainText(approx);
			await expect(page.locator('.currency')).toContainText(
				`Figures in ${currency} are for guidance only`
			);
			await expect(page.locator('.currency')).toContainText('You are charged in euros.');
		});
	});
}

test.describe('navegador sin región', () => {
	test.use({ locale: 'en', extraHTTPHeaders: { 'accept-language': 'en' } });

	test('ve solo euros y puede elegir una moneda', async ({ page }) => {
		await page.goto('/en/precios');

		await expect(page.locator('article.pack').first()).toContainText('€5.00');
		await expect(page.getByText('Approx.')).toHaveCount(0);
		await expect(page.getByLabel('Approximate price in another currency')).toHaveValue('auto');
	});
});

test.describe('región con tipos de hace 8 días', () => {
	test.use({ locale: 'de-CH', extraHTTPHeaders: { 'accept-language': 'de-CH' } });

	test('ve solo euros y la moneda caducada no se ofrece', async ({ page }) => {
		await page.goto('/de/precios');

		await expect(page.locator('article.pack').first()).toContainText('€');
		await expect(page.getByText(/^Ca\. /)).toHaveCount(0);
		const select = page.getByLabel('Ungefährer Preis in einer anderen Währung');
		await expect(select.locator('option[value="USD"]')).toHaveCount(1);
		await expect(select.locator('option[value="CHF"]')).toHaveCount(0);
	});
});

test.describe('selector sin JavaScript', () => {
	test.use({ javaScriptEnabled: false, guardAllow: [/requestfailed: .*\(csp\)|ERR_ABORTED/] });

	test('@critical elige una moneda, la recuerda y la puede quitar', async ({ page }) => {
		await page.goto('/precios');
		await expect(page.getByText('Aprox.')).toHaveCount(0);
		const select = page.getByLabel('Precio aproximado en otra moneda');

		await select.selectOption('GBP');
		await page.getByRole('button', { name: 'Cambiar', exact: true }).click();

		await expect(page).toHaveURL(/\/precios$/);
		await expect(page.locator('article.pack').first()).toContainText(/Aprox\. 4,00\s(GBP|£)/);
		await page.reload();
		await expect(select).toHaveValue('GBP');

		await select.selectOption('none');
		await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
		await expect(select).toHaveValue('none');
		await expect(page.getByText('Aprox.')).toHaveCount(0);
	});
});

test.describe('compra y saldo con región de Estados Unidos', () => {
	// La cuenta está en español: la región sigue saliendo del navegador. Solo lectura: no se guarda ninguna elección.
	test.use({
		storageState: 'e2e/.auth/user.json',
		locale: 'es-US',
		extraHTTPHeaders: { 'accept-language': 'es-US,es;q=0.9' }
	});

	test('@critical la compra deja claro que se cargan euros', async ({ page }) => {
		await page.goto('/panel/comprar');
		await expect(page.locator('article.pack').first()).toContainText(/Aprox\. .*6[.,]25/);

		await page.goto(`/panel/comprar?paquete=${PACK}`);
		await expect(page.getByText(/^Aprox\. .*6[.,]25/)).toBeVisible();
		await expect(
			page.getByText('Se cargan euros; la conversión final la hace tu banco.')
		).toBeVisible();
	});

	test('el saldo en euros lleva su cifra orientativa', async ({ page }) => {
		await page.goto('/panel');

		await expect(page.getByText(/^Aprox\. /)).toBeVisible();
		await expect(page.locator('.currency')).toContainText('El cobro es en euros.');
	});
});

test.describe('320 px', () => {
	test.use({
		viewport: { width: 320, height: 640 },
		storageState: 'e2e/.auth/user.json',
		locale: 'es-US',
		extraHTTPHeaders: { 'accept-language': 'es-US,es;q=0.9' }
	});

	test('@a11y precios, compra y saldo con la cifra no se desbordan', async ({ page }, testInfo) => {
		for (const path of ['/precios', '/panel/comprar', `/panel/comprar?paquete=${PACK}`, '/panel']) {
			await page.goto(path);
			await expect(page.locator('body')).toContainText('Aprox.');
			const width = await page.evaluate(() => document.documentElement.scrollWidth);
			expect.soft(width, `${path} se desborda a 320 px`).toBeLessThanOrEqual(320);
			await checkAccessibility(page, testInfo);
		}
	});
});
