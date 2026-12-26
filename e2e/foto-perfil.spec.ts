// Foto de perfil (spec 011, BE-FR-130 y 131), contra el build. Cada prueba crea su cuenta en la base del servidor E2E.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';
import { ensureAdminAccount, loginAsAdmin } from './admin-account';
import { PASSWORD, uniqueEmail } from './outbox';

const dbPath = () => readFileSync(join('test-results', 'e2e', 'db-path.txt'), 'utf8');

async function newAccount(): Promise<{ id: string; email: string }> {
	const email = uniqueEmail('foto');
	const id = `usr_foto_${randomUUID().slice(0, 8)}`;
	const hash = await hashPassword(PASSWORD);
	const db = new Database(dbPath());
	try {
		const now = Date.now();
		db.prepare(
			`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, created_at, updated_at)
			 VALUES (?, '', ?, 1, 'user', 0, ?, ?, ?)`
		).run(id, email, email, now, now);
		db.prepare(
			`INSERT INTO account (id, user_id, account_id, provider_id, password, created_at, updated_at)
			 VALUES (?, ?, ?, 'credential', ?, ?, ?)`
		).run(`acc_${id}`, id, id, hash, now, now);
	} finally {
		db.close();
	}
	return { id, email };
}

async function login(page: Page, email: string): Promise<void> {
	await page.goto('/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page).toHaveURL(/\/panel$/);
}

/** Mitad roja y mitad azul: el encuadre se distingue en el resultado. */
async function picture(): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
	const blue = await sharp({
		create: { width: 300, height: 300, channels: 3, background: { r: 0, g: 0, b: 255 } }
	})
		.png()
		.toBuffer();
	const buffer = await sharp({
		create: { width: 600, height: 300, channels: 3, background: { r: 255, g: 0, b: 0 } }
	})
		.composite([{ input: blue, left: 300, top: 0 }])
		.jpeg()
		.toBuffer();
	return { name: 'foto.jpg', mimeType: 'image/jpeg', buffer };
}

/** 48 Mpx, como la de un móvil: apaisada en el fichero y girada por EXIF. Al verla derecha, rojo arriba y azul abajo. */
async function largePicture(): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
	const blue = await sharp({
		create: { width: 4000, height: 6000, channels: 3, background: { r: 0, g: 0, b: 255 } }
	})
		.png()
		.toBuffer();
	const buffer = await sharp({
		create: { width: 8000, height: 6000, channels: 3, background: { r: 255, g: 0, b: 0 } }
	})
		.composite([{ input: blue, left: 4000, top: 0 }])
		.withMetadata({ orientation: 6 })
		.jpeg()
		.toBuffer();
	return { name: 'movil.jpg', mimeType: 'image/jpeg', buffer };
}

// Fabricar 48 Mpx tarda unos segundos: se hace una vez, fuera del plazo de cada prueba.
let large: Awaited<ReturnType<typeof largePicture>>;
test.beforeAll(async () => {
	large = await largePicture();
});

const card = (page: Page) => page.getByRole('region', { name: 'Foto de perfil' });
const photo = (page: Page) => card(page).getByRole('img', { name: 'Tu foto de perfil' });

async function overflowOf(page: Page): Promise<number> {
	return page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
}

test('[BE-FR-130/CA1] encuadrar, guardar y quitar la foto, también a 320 px', async ({
	page
}, testInfo) => {
	const account = await newAccount();
	await login(page, account.email);
	await page.goto('/panel/perfil');
	await page.waitForLoadState('networkidle');

	await card(page)
		.getByLabel('Imagen')
		.setInputFiles(await picture());
	const frame = card(page).getByRole('button', { name: 'Encuadre' });
	await expect(frame).toBeVisible();
	await frame.focus();
	// Del centro hacia la derecha: queda la mitad azul.
	for (let step = 0; step < 10; step += 1) await page.keyboard.press('ArrowRight');
	await page.setViewportSize({ width: 320, height: 800 });
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);
	await checkAccessibility(page, testInfo);
	await card(page).getByRole('button', { name: 'Guardar foto' }).click();

	await expect(page.getByText('Foto guardada.')).toBeVisible();
	await expect(photo(page)).toBeVisible();
	const response = await page.request.get('/panel/perfil/foto');
	const pixel = await sharp(await response.body())
		.raw()
		.toBuffer();
	expect(pixel[2]).toBeGreaterThan(200);
	expect(pixel[0]).toBeLessThan(60);
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);

	await card(page).getByRole('checkbox', { name: 'Quiero quitar mi foto' }).check();
	await card(page).getByRole('button', { name: 'Quitar foto' }).click();
	await expect(page.getByText('Foto quitada.')).toBeVisible();
	await expect(photo(page)).toHaveCount(0);
});

test('[BE-FR-130/CA1] una foto de 48 Mpx se reduce en el navegador, derecha y con su encuadre', async ({
	page
}) => {
	const account = await newAccount();
	await login(page, account.email);
	await page.goto('/panel/perfil');
	await page.waitForLoadState('networkidle');

	await card(page).getByLabel('Imagen').setInputFiles(large);
	const frame = card(page).getByRole('button', { name: 'Encuadre' });
	await expect(frame).toBeVisible();
	await expect(
		card(page).getByText('La foto era muy grande y se ha reducido para poder subirla.')
	).toBeVisible();
	const sent = await card(page)
		.getByLabel('Imagen')
		.evaluate(async (input: HTMLInputElement) => {
			const file = input.files?.[0];
			if (file === undefined) return null;
			const image = await createImageBitmap(file);
			return { width: image.width, height: image.height, bytes: file.size };
		});
	expect(sent).toMatchObject({ width: 3072, height: 4096 });
	expect(sent?.bytes).toBeLessThan(8 * 1024 * 1024);
	await frame.focus();
	// Hacia abajo: queda la mitad azul.
	for (let step = 0; step < 12; step += 1) await page.keyboard.press('ArrowDown');
	await card(page).getByRole('button', { name: 'Guardar foto' }).click();

	await expect(page.getByText('Foto guardada.')).toBeVisible();
	const response = await page.request.get('/panel/perfil/foto');
	const { data, info } = await sharp(await response.body())
		.raw()
		.toBuffer({ resolveWithObject: true });
	// Color de la columna central a cierta altura: rojo o azul.
	const at = (row: number) => {
		const start = (row * info.width + info.width / 2) * info.channels;
		return (data[start] ?? 0) > (data[start + 2] ?? 0) ? 'rojo' : 'azul';
	};
	// Derecha: el rojo arriba. Y encuadrada abajo: el límite queda a un tercio y no a la mitad.
	expect([at(40), at(110), at(220)]).toEqual(['rojo', 'azul', 'azul']);
});

test.describe('rechazo', () => {
	test.use({ guardAllow: [/status of 400 \(Bad Request\)/] });

	test('[BE-FR-130/CA1] un fichero que no es una imagen se rechaza y se explica', async ({
		page
	}) => {
		const account = await newAccount();
		await login(page, account.email);
		await page.goto('/panel/perfil');
		await page.waitForLoadState('networkidle');

		await card(page)
			.getByLabel('Imagen')
			.setInputFiles({
				name: 'no.png',
				mimeType: 'image/png',
				buffer: Buffer.from('no soy una imagen')
			});
		await card(page).getByRole('button', { name: 'Guardar foto' }).click();

		await expect(
			card(page).getByText('Ese fichero no es una imagen JPEG, PNG o WebP.')
		).toBeVisible();
	});
});

test.describe('sin JavaScript', () => {
	test.use({ javaScriptEnabled: false, guardAllow: [/requestfailed: .*\(csp\)/] });

	test('[BE-FR-130/CA2] se avisa del recorte central y la foto se guarda', async ({ page }) => {
		const account = await newAccount();
		await login(page, account.email);
		await page.goto('/panel/perfil');
		// Chromium no pinta `<noscript>` con la ejecución desactivada por Playwright: se comprueba en el HTML servido.
		const html = await (await page.request.get('/panel/perfil')).text();
		expect(html).toMatch(/<noscript><p[^>]*>Sin JavaScript se guarda el recorte central/);

		await card(page)
			.getByLabel('Imagen')
			.setInputFiles(await picture());
		await card(page).getByRole('button', { name: 'Guardar foto' }).click();

		await expect(photo(page)).toBeVisible();
	});

	test.describe('imagen demasiado grande', () => {
		// Un solo patrón: una lista de dos elementos la tomaría Playwright por `[valor, opciones]`.
		test.use({ guardAllow: [/requestfailed: .*\(csp\)|status of 400 \(Bad Request\)/] });

		test('[BE-FR-130/CA2] una de 48 Mpx no se reduce y se explica', async ({ page }) => {
			const account = await newAccount();
			await login(page, account.email);
			await page.goto('/panel/perfil');

			await card(page).getByLabel('Imagen').setInputFiles(large);
			await card(page).getByRole('button', { name: 'Guardar foto' }).click();

			await expect(card(page).getByText('como máximo 24 megapíxeles')).toBeVisible();
		});
	});
});

test('[BE-FR-130/CA4] el administrador la quita con motivo y la persona lo ve', async ({
	page,
	baseURL,
	browserName
}, testInfo) => {
	test.skip(browserName !== 'chromium', 'la administración solo se prueba en Chromium');
	await ensureAdminAccount(baseURL);
	const account = await newAccount();
	await login(page, account.email);
	await page.goto('/panel/perfil');
	await page.waitForLoadState('networkidle');
	await card(page)
		.getByLabel('Imagen')
		.setInputFiles(await picture());
	await card(page).getByRole('button', { name: 'Guardar foto' }).click();
	await expect(photo(page)).toBeVisible();

	await page.context().clearCookies();
	await loginAsAdmin(page);
	await page.goto(`/admin/usuarios/${account.id}`);
	await page.waitForLoadState('networkidle');
	const section = page.getByRole('region', { name: 'Foto de perfil' });
	await section.getByRole('textbox', { name: 'Motivo' }).fill('Imagen inapropiada');
	await section.getByRole('checkbox').check();
	await page.setViewportSize({ width: 320, height: 800 });
	expect(await overflowOf(page)).toBeLessThanOrEqual(0);
	await checkAccessibility(page, testInfo);
	await section.getByRole('button', { name: 'Quitar foto' }).click();
	await expect(page).toHaveURL(/aviso=saved&auditoria=aud_/);
	await expect(section.getByText('Sin foto: en la web se ven sus iniciales.')).toBeVisible();

	await page.context().clearCookies();
	await login(page, account.email);
	await page.goto('/panel/perfil');
	await expect(
		card(page).getByText('El administrador ha retirado tu foto. Puedes subir otra.')
	).toBeVisible();
});
