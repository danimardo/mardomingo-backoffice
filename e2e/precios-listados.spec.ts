// Precios (BE-FR-113) y divisores de columnas (BE-FR-115): a 320 px, sin desbordamiento y sin JavaScript.
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';

test('@BE-FR-113 @a11y precios muestra paquetes antes que operaciones y es accesible', async ({
	page
}, testInfo) => {
	await page.goto('/precios');

	const headings = page.getByRole('heading', { level: 2 });
	await expect(headings.first()).toHaveText('Paquetes de créditos');
	await expect(page.getByRole('heading', { name: 'Preguntas frecuentes' })).toBeVisible();
	await checkAccessibility(page, testInfo);
});

test.describe('sin JavaScript y a 320 px', () => {
	test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
	test.use({ guardAllow: [/requestfailed: .*\(csp\)/] });

	test('@BE-FR-113 @UX-16 precios se lee sin desbordar y las preguntas se abren', async ({
		page
	}) => {
		await page.goto('/precios');

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		await page.getByText('¿Es una suscripción?').click();
		await expect(page.getByText('sin cuota periódica')).toBeVisible();
	});
});
