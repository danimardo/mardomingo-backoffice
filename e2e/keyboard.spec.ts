// Teclado en las páginas públicas (T361; UX-16, WCAG 2.1.1). El primer Tab llega al enlace de saltar al contenido; Enter lleva el
// foco a `#contenido`; el selector de tema se maneja con Enter y Espacio. Los desplegables nativos (menú de cuenta y datos de
// facturación) se prueban con sesión. Los diálogos y el `Sidebar` no existen en v4 (ver 16.5): no hay nada que probar aquí.
import { expect, test } from './fixtures';
import { PANEL_E2E_EMAIL, PANEL_E2E_PASSWORD, WEBKIT_SECURE_COOKIE_SKIP } from './constants';

// WebKit no recorre los enlaces con Tab por defecto (la opción «Tab to links» de Safari): ahí el foco se pone por script,
// y el Tab real se verifica en Chromium y Firefox.
test('@UX-16 el primer Tab llega a «saltar al contenido» y Enter lleva el foco al contenido', async ({
	page,
	browserName
}) => {
	await page.goto('/');
	if (browserName === 'webkit') {
		await page.getByRole('link', { name: /saltar al contenido|ir al contenido/i }).focus();
	} else {
		await page.keyboard.press('Tab');
	}

	const skip = page.getByRole('link', { name: /saltar al contenido|ir al contenido/i });
	await expect(skip).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('#contenido')).toBeVisible();
});

test('@UX-16 el selector de tema se maneja con teclado y cambia el tema', async ({
	page,
	browserName
}) => {
	test.skip(browserName === 'webkit', WEBKIT_SECURE_COOKIE_SKIP);
	await page.goto('/');
	const dark = page.getByRole('button', { name: 'Oscuro' }).first();
	await dark.focus();
	await page.keyboard.press('Enter');
	await page.waitForLoadState('networkidle');

	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('@UX-16 Tab recorre la cabecera sin dejar foco atrapado', async ({ page }) => {
	await page.goto('/');
	const seen = new Set<string>();
	for (let index = 0; index < 25; index += 1) {
		await page.keyboard.press('Tab');
		const label = await page.evaluate(() => document.activeElement?.tagName ?? 'none');
		seen.add(label);
	}
	expect(seen.size).toBeGreaterThan(1);
});

// Espaciado de texto de WCAG 1.4.12 (interlineado 1,5; párrafos 2; letras 0,12 em; palabras 0,16 em) y zoom al 200 %
// aproximado con `zoom` del documento (Playwright no expone el zoom del navegador). Sin pérdida de contenido: nada
// desborda horizontalmente ni queda recortado. T361.
const SPACING_RULES = [
	'* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }',
	'p { margin-bottom: 2em !important; }'
];

for (const route of ['/', '/login', '/registro', '/precios']) {
	test(`@UX-16 ${route} sin pérdida de contenido con el espaciado de texto de WCAG`, async ({
		page
	}) => {
		await page.goto(route);
		await page.waitForLoadState('networkidle');
		// La CSP de la app bloquea los estilos en línea: las reglas van por CSSOM, que sí está permitido.
		await page.evaluate((rules) => {
			const sheet = document.styleSheets[0];
			for (const rule of rules) sheet?.insertRule(rule, sheet.cssRules.length);
		}, SPACING_RULES);

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(
			overflow,
			`desbordamiento de ${String(overflow)} px con el espaciado`
		).toBeLessThanOrEqual(0);
	});

	test(`@UX-16 ${route} con zoom del 200 % no desborda en 640 px`, async ({ page }) => {
		await page.setViewportSize({ width: 640, height: 800 });
		await page.goto(route);
		await page.waitForLoadState('networkidle');
		await page.evaluate(() => {
			document.documentElement.style.zoom = '2';
		});

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow, `desbordamiento de ${String(overflow)} px al 200 %`).toBeLessThanOrEqual(0);
	});
}

// Zona táctil de 44 px a 390 px (T361; 16.5). Enlaces y botones: altura de la caja más el pseudo-elemento que amplía su área.
// Casillas: su etiqueta es la zona de pulsación. Medido en el DOM real; sin cambiar la maquetación.
for (const route of ['/', '/login', '/registro', '/precios']) {
	test(`@UX-16 ${route} a 390 px, los enlaces, botones y casillas miden al menos 44 px de alto`, async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(route);
		await page.waitForLoadState('networkidle');

		const small = await page.evaluate(() => {
			const bad: string[] = [];
			const hit = (el: Element, name: string): void => {
				const box = el.getBoundingClientRect();
				if (box.width === 0 || box.height === 0) return;
				const pseudo = getComputedStyle(el, '::before');
				// La zona táctil es la mayor entre la caja y el pseudo-elemento de `app.css` (44 px de alto, centrado).
				const zona =
					pseudo.content !== 'none' && pseudo.position === 'absolute'
						? parseFloat(pseudo.height)
						: 0;
				const touch = Math.max(box.height, zona);
				if (touch < 44) bad.push(`${name} ${String(Math.round(touch))}px`);
			};
			for (const el of document.querySelectorAll('a[href], button'))
				// Diagnóstico (2026-10-26): el fallo de CI en Firefox decía solo «a 43px»; se nombra el elemento por su texto y destino.
				hit(
					el,
					`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}" → ${el.getAttribute('href') ?? '(sin href)'}`
				);
			for (const box of document.querySelectorAll('input[type="checkbox"]')) {
				const label = document.querySelector(`label[for="${box.id}"]`);
				if (label !== null) hit(label, 'label de casilla');
			}
			return bad;
		});
		expect(small, small.join(' | ')).toEqual([]);
	});
}

// Título y encabezado (16.5; WCAG 2.4.2): el `h1` coincide con la parte del `<title>` antes de un separador de marca, si la
// hay. El texto del enlace de navegación no se compara: puede ser más corto que el `h1` («Precios» frente a «Precios orientativos»).

for (const route of ['/login', '/registro', '/precios', '/recuperar']) {
	test(`@UX-16 ${route} el h1 coincide con la parte del título antes de la marca`, async ({
		page
	}) => {
		await page.goto(route);
		await page.waitForLoadState('networkidle');

		const title = await page.title();
		const heading = (await page.getByRole('heading', { level: 1 }).textContent())?.trim() ?? '';
		const beforeBrand = title.split(' · ')[0]?.split(' — ')[0]?.split(' | ')[0]?.trim() ?? '';
		expect(beforeBrand).toBe(heading);
	});
}

// Navegación del panel con teclado (T361; 16.5): Tab entra en la navegación, Mayús+Tab sale de ella y el foco es visible.
test('@UX-16 la navegación del panel se recorre con Tab y Mayús+Tab, con foco visible', async ({
	page,
	browserName
}) => {
	await page.goto('/login');
	await page.waitForLoadState('networkidle');
	await page.getByLabel('Email').fill(PANEL_E2E_EMAIL);
	await page.getByLabel('Contraseña', { exact: true }).fill(PANEL_E2E_PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await page.waitForURL(/\/panel$/);
	await page.waitForLoadState('networkidle');

	// La página actual se marca en la navegación (16.5): aria-current="page" además de la señal visual.
	await expect(
		page
			.getByRole('navigation', { name: 'Navegación del panel' })
			.getByRole('link', { name: 'Resumen' })
	).toHaveAttribute('aria-current', 'page');

	const insideNav = (): Promise<boolean> =>
		page.evaluate(
			() => document.activeElement?.closest('nav[aria-label="Navegación del panel"]') !== null
		);
	// En WebKit el Tab no recorre los enlaces (ver la prueba del primer Tab): el foco entra por script y se comprueba lo demás.
	let entered = false;
	if (browserName === 'webkit') {
		await page
			.getByRole('navigation', { name: 'Navegación del panel' })
			.getByRole('link', { name: 'Resumen' })
			.focus();
		entered = await insideNav();
	} else {
		for (let step = 0; step < 40 && !entered; step += 1) {
			await page.keyboard.press('Tab');
			entered = await insideNav();
		}
	}
	expect(entered, 'Tab llega a la navegación del panel').toBe(true);

	// `:focus-visible` no se aplica en WebKit a un foco puesto por script (ver arriba): ahí no se mide el contorno.
	if (browserName !== 'webkit') {
		const outline = await page.evaluate(
			() => getComputedStyle(document.activeElement ?? document.body).outlineStyle
		);
		expect(outline, 'el foco de la navegación es visible').not.toBe('none');
	}

	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Shift+Tab');
	expect(await insideNav(), 'Mayús+Tab sale de la navegación').toBe(false);
});

// Menú de cuenta con teclado (T361; 16.5): `<details>` nativo. Enter abre el `<summary>`, Tab recorre sus enlaces y, al salir
// del menú, el foco sigue en la página sin quedar atrapado.
test.describe('menú de cuenta con teclado', () => {
	test.use({ storageState: 'e2e/.auth/user.json' });

	test('@UX-16 el menú de cuenta se abre con Enter, recorre sus enlaces con Tab y no atrapa el foco', async ({
		page,
		browserName
	}) => {
		// WebKit no recorre los enlaces con Tab por defecto (ver el primer test de este fichero): se prueba en Chromium y Firefox.
		test.skip(browserName === 'webkit', 'WebKit no recorre enlaces con Tab por defecto');
		await page.goto('/panel');
		const menu = page.locator('details.menu');
		await menu.locator('summary').focus();
		await page.keyboard.press('Enter');
		await expect(menu).toHaveAttribute('open', '');

		const inside: boolean[] = [];
		for (let press = 0; press < 6; press += 1) {
			await page.keyboard.press('Tab');
			inside.push(await menu.evaluate((el) => el.contains(document.activeElement)));
		}

		expect(inside[0], 'el primer Tab entra en el menú').toBe(true);
		expect(inside.at(-1), 'el foco sale del menú y no queda atrapado').toBe(false);
	});

	test('@UX-16 el menú de cuenta se alcanza con Tab y su resumen muestra el foco', async ({
		page,
		browserName
	}) => {
		test.skip(
			browserName === 'webkit',
			'WebKit no recorre enlaces con Tab por defecto (ver el primer test de este fichero)'
		);
		await page.goto('/panel');
		const summary = page.locator('details.menu > summary');
		let focused = false;
		for (let step = 0; step < 40 && !focused; step += 1) {
			await page.keyboard.press('Tab');
			focused = await summary.evaluate((el) => el === document.activeElement);
		}
		expect(focused, 'Tab llega al resumen del menú de cuenta').toBe(true);

		const outline = await summary.evaluate((el) => getComputedStyle(el).outlineStyle);
		expect(outline, 'el foco del resumen del menú es visible').not.toBe('none');
	});

	test('@UX-16 el menú de cuenta se abre y se cierra con Espacio y con Enter', async ({
		page,
		browserName
	}) => {
		test.skip(
			browserName === 'webkit',
			'WebKit no recorre enlaces con Tab por defecto (ver el primer test de este fichero)'
		);
		await page.goto('/panel');
		const menu = page.locator('details.menu');
		await menu.locator('summary').focus();

		await page.keyboard.press('Space');
		await expect(menu).toHaveAttribute('open', '');
		await page.keyboard.press('Space');
		await expect(menu).not.toHaveAttribute('open');
		await page.keyboard.press('Enter');
		await expect(menu).toHaveAttribute('open', '');
		await page.keyboard.press('Enter');
		await expect(menu).not.toHaveAttribute('open');
	});
});

// Desplegable nativo de datos de facturación de la confirmación de compra (`<details>` de `PurchaseStep`): se alcanza con Tab
// desde la casilla anterior, se abre con Enter y muestra foco visible. Es un desplegable, no un diálogo.
test.describe('desplegable de facturación con teclado', () => {
	test.use({ storageState: 'e2e/.auth/user.json' });

	test('@BE-FR-25 @UX-16 el desplegable de facturación se alcanza con Tab, se abre con Enter y muestra el foco', async ({
		page,
		browserName
	}) => {
		test.skip(
			browserName === 'webkit',
			'WebKit no recorre enlaces con Tab por defecto (ver el primer test de este fichero)'
		);
		await page.goto('/panel/comprar?paquete=pck_seed_5eur');
		const billing = page.locator('form details');
		const summary = billing.locator('summary');
		await expect(summary).toBeVisible();
		await expect(billing).not.toHaveAttribute('open');

		await page.locator('input[name="wantsFullInvoice"]').focus();
		// Entre la casilla y el desplegable está el «?» de la casilla (spec 011).
		await page.keyboard.press('Tab');
		await expect(
			page.locator('input[name="wantsFullInvoice"] ~ .field-help button.trigger')
		).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(summary).toBeFocused();
		const outline = await summary.evaluate((el) => getComputedStyle(el).outlineStyle);
		expect(outline, 'el foco del desplegable de facturación es visible').not.toBe('none');

		await page.keyboard.press('Enter');
		await expect(billing).toHaveAttribute('open', '');
	});
});
