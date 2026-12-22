// Panel en pantallas estrechas (004, T038; RD-FR-07, RD-FR-08, UX-21): el saldo no se parte ni desborda a 320 px y las
// tablas son filas-tarjeta a 390 px. Solo lectura, con la cuenta sembrada.
import { expect, test } from './fixtures';

test.use({ storageState: 'e2e/.auth/user.json' });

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
		for (const row of await page.locator('tbody tr').all()) {
			await expect(row).toHaveCSS('display', 'block');
		}
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});
}
