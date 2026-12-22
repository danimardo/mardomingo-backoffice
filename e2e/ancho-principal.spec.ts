// Ancho del principal por ruta (rediseño 004, T013a; RD-FR-22): la portada mide hasta 62 rem, Precios y las fichas públicas
// hasta 56 rem y el resto de páginas mantiene los 60 rem de siempre. Se mide el `<main>` real a 1440 px de ancho.
import { expect, test } from './fixtures';

const REM = 16;

async function mainWidth(page: import('@playwright/test').Page, path: string): Promise<number> {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(path);
	const box = await page.locator('main#contenido').boundingBox();
	if (box === null) throw new Error(`Sin <main> en ${path}`);
	return Math.round(box.width);
}

test.describe('@RD-FR-22 ancho del principal por ruta', () => {
	test('la portada mide 62 rem', async ({ page }) => {
		expect(await mainWidth(page, '/')).toBe(62 * REM);
	});

	test('Precios y la ficha pública de una app miden 56 rem', async ({ page }) => {
		expect(await mainWidth(page, '/precios')).toBe(56 * REM);
		expect(await mainWidth(page, '/apps/secretario')).toBe(56 * REM);
	});

	test('el acceso y el resto de páginas mantienen 60 rem', async ({ page }) => {
		expect(await mainWidth(page, '/login')).toBe(60 * REM);
		expect(await mainWidth(page, '/terminos')).toBe(60 * REM);
	});
});
