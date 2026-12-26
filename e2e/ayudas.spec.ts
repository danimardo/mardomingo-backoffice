// Ayudas «?» de los campos (spec 011, BE-FR-127/128): abrir y cerrar con ratón y teclado, una sola abierta, sin perder lo
// escrito, sin JavaScript y sin desbordar a 320 px. Las de administración usan la cuenta única, así que solo en Chromium.
import type { Page } from '@playwright/test';
import { ensureAdminAccount, loginAsAdmin } from './admin-account';
import { expect, test } from './fixtures';
import { E2E_ADMIN_EMAIL, PANEL_E2E_EMAIL, PANEL_E2E_PASSWORD } from './constants';
import { checkAccessibility } from './fixtures/axe';
import { PASSWORD } from './outbox';

const helpButton = (page: Page, subject: string) =>
	page.getByRole('button', { name: `Ayuda sobre ${subject}`, exact: true });

test.describe('ayudas de administración', () => {
	test.skip(({ browserName }) => browserName !== 'chromium', 'un solo administrador por base');

	test.beforeAll(async ({ baseURL }) => {
		await ensureAdminAccount(baseURL);
	});

	test('[BE-FR-127/CA1] se abre y se cierra con botón, Escape y pulsando fuera, sin perder lo escrito', async ({
		page
	}) => {
		await loginAsAdmin(page);
		await page.goto('/admin/apps');
		const slug = page.locator('#slug');
		await slug.fill('a-medias');
		const panel = page.locator('#slug-help');

		await helpButton(page, 'Identificador (slug)').click();
		await expect(panel).toBeVisible();
		await expect(panel).toContainText('Para qué sirve');
		await panel.getByRole('button', { name: 'Cerrar' }).click();
		await expect(panel).toBeHidden();

		await helpButton(page, 'Identificador (slug)').focus();
		await page.keyboard.press('Enter');
		await expect(panel).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(panel).toBeHidden();
		await expect(helpButton(page, 'Identificador (slug)')).toBeFocused();

		await helpButton(page, 'Identificador (slug)').click();
		await expect(panel).toBeVisible();
		await page.mouse.click(5, 5);
		await expect(panel).toBeHidden();
		await expect(slug).toHaveValue('a-medias');
		await expect(page).toHaveURL(/\/admin\/apps$/);
	});

	test('[BE-FR-127/CA2] solo hay una ayuda abierta a la vez', async ({ page }) => {
		await loginAsAdmin(page);
		await page.goto('/admin/apps');

		await helpButton(page, 'Identificador (slug)').click();
		await page.keyboard.press('Escape');
		await helpButton(page, 'Identificador (slug)').click();
		// El fondo tapa el resto: la segunda se abre desde el teclado, que es como se llega a ella con una abierta.
		await helpButton(page, 'Nombre').focus();
		await page.keyboard.press('Enter');

		await expect(page.locator('#nombre-help')).toBeVisible();
		await expect(page.locator('#slug-help')).toBeHidden();
	});

	for (const scheme of ['light', 'dark'] as const) {
		test(`una ayuda abierta es accesible con tema ${scheme} y cabe a 320 px`, async ({
			page
		}, testInfo) => {
			await page.emulateMedia({ colorScheme: scheme });
			await loginAsAdmin(page);
			await page.setViewportSize({ width: 320, height: 640 });
			await page.goto('/admin/apps');

			await helpButton(page, 'Identificador (slug)').click();
			await expect(page.locator('#slug-help')).toBeVisible();

			const box = await page.locator('#slug-help').boundingBox();
			expect(box).not.toBeNull();
			expect(box?.x).toBeGreaterThanOrEqual(0);
			expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow).toBeLessThanOrEqual(0);
			await checkAccessibility(page, testInfo);
		});
	}

	test.describe('sin JavaScript', () => {
		// Sin JavaScript el navegador bloquea las precargas de módulos por la CSP: no afecta a la página (como en no-js.spec).
		test.use({ javaScriptEnabled: false, guardAllow: [/requestfailed: .*\(csp\)/] });

		test('[BE-FR-127/CA3] la ayuda se abre y se cierra igual', async ({ page }) => {
			await page.goto('/login');
			await page.getByLabel('Email').fill(E2E_ADMIN_EMAIL);
			await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
			await page.getByRole('button', { name: 'Entrar' }).click();
			await page.goto('/admin/apps');

			await helpButton(page, 'Identificador (slug)').click();
			await expect(page.locator('#slug-help')).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(page.locator('#slug-help')).toBeHidden();
		});
	});
});

test.describe('ayudas de la cuenta en otro idioma', () => {
	test.use({ locale: 'de-DE', extraHTTPHeaders: { 'accept-language': 'de' } });

	test('[BE-FR-128/CA1] todas las ayudas del registro caben a 320 px en alemán', async ({
		page
	}, testInfo) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await page.goto('/registro');
		const triggers = page.getByRole('button', { name: /^Hilfe zu / });
		const count = await triggers.count();
		expect(count).toBeGreaterThanOrEqual(7);

		for (let index = 0; index < count; index += 1) {
			await triggers.nth(index).click();
			const panel = page.locator('[popover]:popover-open');
			await expect(panel).toBeVisible();
			const box = await panel.boundingBox();
			expect(box?.x).toBeGreaterThanOrEqual(0);
			expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
			await page.keyboard.press('Escape');
			await expect(panel).toBeHidden();
		}
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);

		await page.getByRole('button', { name: 'Hilfe zu Passwort', exact: true }).click();
		await expect(page.locator('#password-help')).toContainText('Das Passwort');
		await checkAccessibility(page, testInfo);
	});
});

test.describe('ayudas de la cuenta sin JavaScript', () => {
	test.use({ javaScriptEnabled: false, guardAllow: [/requestfailed: .*\(csp\)/] });

	test('[BE-FR-127/CA3] la ayuda del registro se abre y se cierra sin perder lo escrito', async ({
		page
	}) => {
		await page.goto('/registro');
		const email = page.locator('#email');
		await email.fill('a-medias@ejemplo.es');

		await helpButton(page, 'Email').click();
		const panel = page.locator('#email-help');
		await expect(panel).toBeVisible();
		await panel.getByRole('button', { name: 'Cerrar' }).click();
		await expect(panel).toBeHidden();
		await expect(email).toHaveValue('a-medias@ejemplo.es');
		await expect(page).toHaveURL(/\/registro$/);
	});
});

test.describe('ayudas de las tarjetas del panel', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/login');
		await page.waitForLoadState('networkidle');
		await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
		await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
		await page.getByRole('button', { name: 'Entrar' }).click();
		await expect(page).toHaveURL(/\/panel$/);
	});

	for (const route of ['/panel', '/panel/perfil', '/panel/comprar', '/panel/sesiones']) {
		test(`[BE-FR-128/CA2] ${route}: las ayudas se abren y caben a 320 px`, async ({
			page
		}, testInfo) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await page.goto(route);
			await page.waitForLoadState('networkidle');
			const triggers = page.getByRole('button', { name: /^Ayuda sobre / });
			const count = await triggers.count();
			expect(count).toBeGreaterThan(0);

			// El «?» de una tarjeta o de un campo queda centrado con el texto de su fila.
			const offsets = await page.evaluate(() =>
				[...document.querySelectorAll('.card-head, .label-row, .name-row, .eyebrow-row')].flatMap(
					(row) => {
						const trigger = row.querySelector('.field-help .trigger');
						const text = row.firstElementChild;
						if (!trigger || !text) return [];
						const a = text.getBoundingClientRect();
						const b = trigger.getBoundingClientRect();
						return [Math.abs(b.y + b.height / 2 - (a.y + a.height / 2))];
					}
				)
			);
			expect(Math.max(0, ...offsets), 'desalineación del «?»').toBeLessThanOrEqual(1);

			for (let index = 0; index < count; index += 1) {
				if (!(await triggers.nth(index).isVisible())) continue;
				await triggers.nth(index).click();
				const panel = page.locator('[popover]:popover-open');
				await expect(panel).toBeVisible();
				const box = await panel.boundingBox();
				expect(box?.x).toBeGreaterThanOrEqual(0);
				expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
				await page.keyboard.press('Escape');
				await expect(panel).toBeHidden();
			}
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow).toBeLessThanOrEqual(0);
			await checkAccessibility(page, testInfo);
		});
	}
});
