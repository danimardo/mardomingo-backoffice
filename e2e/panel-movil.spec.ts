// Panel en pantallas estrechas (004, T038; RD-FR-07, RD-FR-08, UX-21): el saldo no se parte ni desborda a 320 px y las
// tablas son filas-tarjeta a 390 px. Solo lectura, con la cuenta sembrada del panel, que es la que tiene movimientos y consumo.
import { PANEL_E2E_EMAIL, PANEL_E2E_PASSWORD } from './constants';
import { expect, test } from './fixtures';

test.beforeEach(async ({ page }) => {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
	await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page).toHaveURL(/\/panel$/);
	await page.waitForLoadState('networkidle');
});

test('@UX-16 la cifra del saldo cabe en una línea a 320 px', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto('/panel');
	const balance = page.getByRole('region', { name: 'Tu saldo' });
	await expect(balance).toBeVisible();
	for (const value of await balance.locator('.value').all()) {
		await expect(value).toHaveCSS('white-space', 'nowrap');
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

for (const route of ['/panel', '/panel/movimientos', '/panel/consumo']) {
	test(`@UX-16 ${route} muestra las tablas como tarjetas por fila a 390 px`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(route);
		// El resumen puede no tener bolsas; movimientos y consumo siempre tienen filas sembradas.
		if (route !== '/panel') await expect(page.locator('tbody tr').first()).toBeVisible();
		for (const row of await page.locator('tbody tr').all()) {
			await expect(row).toHaveCSS('display', 'block');
		}
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});
}

// Fechas del panel en español (004): las tablas muestran dd/mm/aaaa, no el formato ISO de los datos.
for (const route of ['/panel/movimientos', '/panel/consumo']) {
	test(`@UX-09 ${route} muestra las fechas como dd/mm/aaaa`, async ({ page }) => {
		await page.goto(route);
		await expect(page.locator('tbody td').first()).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
	});
}
