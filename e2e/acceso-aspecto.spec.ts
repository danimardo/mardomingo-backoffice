// Aspecto de las pantallas de acceso del rediseño 004 (T020; RD-FR-03, RD-FR-05, RD-FR-06, RD-FR-13): tarjeta de 27,5 rem,
// botón primario de ancho completo y casillas con el color de marca al marcarse. Mide en el navegador real a 1440 px.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

async function colorOf(page: Page, token: string): Promise<string> {
	return page.evaluate((name) => {
		const probe = document.createElement('span');
		probe.style.backgroundColor = `var(${name})`;
		document.body.append(probe);
		const color = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return color;
	}, token);
}

test.describe('@RD-FR-13 aspecto de las pantallas de acceso', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
	});

	test('el inicio de sesión es una tarjeta de 27,5 rem con el botón primario a ancho completo', async ({
		page
	}) => {
		await page.goto('/login');

		const card = await page.locator('section.card').boundingBox();
		const button = await page.getByRole('button', { name: 'Entrar' }).boundingBox();
		if (card === null || button === null) throw new Error('Sin tarjeta o botón');
		expect(Math.round(card.width)).toBe(27.5 * 16);
		// Ancho de la tarjeta menos su relleno de 2 rem a cada lado.
		expect(Math.round(button.width)).toBe(Math.round(card.width) - 2 * 32 - 2);
	});

	test('las casillas del registro se rellenan con el color de marca al marcarse', async ({
		page
	}) => {
		await page.goto('/registro');

		const first = page.getByRole('checkbox').first();
		const before = await first.evaluate((el) => getComputedStyle(el).backgroundColor);
		await first.check();
		const after = await first.evaluate((el) => getComputedStyle(el).backgroundColor);

		expect(after).toBe(await colorOf(page, '--interactive-primary'));
		expect(after).not.toBe(before);
	});

	test('mide si el registro cabe sin desplazamiento vertical a 1440×900 (SC-008)', async ({
		page
	}, testInfo) => {
		await page.goto('/registro');

		const { scrollHeight, innerHeight } = await page.evaluate(() => ({
			scrollHeight: document.documentElement.scrollHeight,
			innerHeight: window.innerHeight
		}));
		testInfo.annotations.push({
			type: 'SC-008',
			description: `scrollHeight ${String(scrollHeight)} px frente a ${String(innerHeight)} px de ventana`
		});
		// Medición, no umbral: el valor real se anota para decidir SC-008 (tasks T021).
		expect(scrollHeight).toBeGreaterThan(0);
	});
});
