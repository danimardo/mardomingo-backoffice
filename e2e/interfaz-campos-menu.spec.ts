// Arreglos de interfaz: el menú «Cuenta» se cierra (al elegir, al pulsar fuera y con Escape, y sin JavaScript sigue
// abriendo) y los controles de una misma fila de formulario quedan a la misma altura aunque sus etiquetas ocupen distinto
// número de líneas. Solo lectura, con la cuenta sembrada del panel.
import type { Page } from '@playwright/test';
import { PANEL_E2E_EMAIL, PANEL_E2E_PASSWORD } from './constants';
import { expect, test } from './fixtures';

async function login(page: Page): Promise<void> {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
	await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page).toHaveURL(/\/panel$/);
	await page.waitForLoadState('networkidle');
}

/**
 * Pares de controles de un mismo formulario en la misma fila (se solapan en vertical) cuyo borde superior no coincide.
 */
async function misaligned(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const found: string[] = [];
		for (const grid of document.querySelectorAll('.field-rows')) {
			const controls = [...grid.querySelectorAll('[data-field] > [data-part="control"]')].map(
				(node) => ({
					id: node.id || node.querySelector('input')?.id,
					box: node.getBoundingClientRect()
				})
			);
			for (const [index, a] of controls.entries()) {
				for (const b of controls.slice(index + 1)) {
					const sameRow = a.box.top < b.box.bottom && b.box.top < a.box.bottom;
					if (sameRow && Math.abs(a.box.top - b.box.top) > 1)
						found.push(`${String(a.id)}/${String(b.id)}`);
				}
			}
		}
		return found;
	});
}

test.describe('menú de cuenta', () => {
	test.beforeEach(async ({ page }) => {
		await login(page);
	});

	test('se cierra al elegir, al pulsar fuera y con Escape', async ({ page }) => {
		const menu = page.locator('header details');
		const summary = menu.locator('summary');

		await summary.click();
		await menu.getByRole('link', { name: 'Mi cuenta' }).click();
		await expect(menu).not.toHaveAttribute('open');

		await summary.click();
		await expect(menu).toHaveAttribute('open');
		await page.locator('main').click({ position: { x: 5, y: 5 } });
		await expect(menu).not.toHaveAttribute('open');

		await summary.click();
		await page.keyboard.press('Escape');
		await expect(menu).not.toHaveAttribute('open');
		await expect(summary).toBeFocused();
	});
});

test.describe('menú de cuenta sin JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	// Sin JavaScript, el navegador anota como fallidos los módulos que no ejecuta (como en `no-js.spec.ts`).
	test.use({ guardAllow: [/requestfailed: .*\(csp\)/] });

	test('abre y cierra como un details nativo', async ({ page }) => {
		await page.goto('/login');
		await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
		await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
		await page.getByRole('button', { name: 'Entrar' }).click();
		await expect(page).toHaveURL(/\/panel$/);
		const menu = page.locator('header details');

		await menu.locator('summary').click();
		await expect(menu.getByRole('link', { name: 'Mi cuenta' })).toBeVisible();
		await menu.locator('summary').click();
		await expect(menu).not.toHaveAttribute('open');
	});
});

test.describe('filas de formulario alineadas', () => {
	test.beforeEach(async ({ page }) => {
		await login(page);
	});

	for (const route of [
		'/panel/perfil',
		'/panel/consumo',
		'/panel/movimientos',
		'/panel/facturas'
	]) {
		test(`${route} alinea los controles de cada fila a varios anchos`, async ({ page }) => {
			await page.goto(route);
			for (const width of [320, 390, 768, 1024, 1440]) {
				await page.setViewportSize({ width, height: 900 });
				await expect
					.poll(() => misaligned(page), { message: `${route} a ${String(width)} px` })
					.toEqual([]);
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				expect(overflow, `${route} desborda a ${String(width)} px`).toBeLessThanOrEqual(0);
			}
		});
	}
});

test('/panel/perfil: la alineación no añade huecos entre campos apilados', async ({ page }) => {
	await login(page);
	await page.goto('/panel/perfil');
	const above = await page.locator('#fiscal-nombre').boundingBox();
	const label = await page.locator('label[for="fiscal-nif"]').boundingBox();
	// Un hueco de rejilla (16 px): las pistas vacías de ayuda y error no suman nada.
	if (above === null || label === null) throw new Error('los campos de facturación deben verse');
	expect(label.y - (above.y + above.height)).toBeCloseTo(16, 0);
});
