// Contraste sobre la composición real (T462; DS-09; constitución XIII «Temas»): axe no calcula el cristal (`backdrop-filter`) ni el
// fondo animado, así que aquí se mide. Para cada texto visible dentro de una superficie de cristal (`[data-surface="glass"]`):
// se anota su color y su caja, se oculta el texto, se captura el fondo compuesto que queda debajo y se calcula la razón de
// contraste WCAG contra el píxel más claro y el más oscuro de esa caja (peor caso). El fondo ambiental se mide en tres puntos de
// su recorrido. Solo Chromium. Es una medida de laboratorio con datos de prueba: no sustituye a la revisión manual de UX.
import type { Page, TestInfo } from '@playwright/test';
import { expect, test } from './fixtures';
import { emulate, emulateReducedTransparency, recordUx } from './fixtures/ux-emulation';

/** Efectos normales y transparencia reducida del dispositivo (con ella el cristal pasa a opaco). */
const EFFECTS = ['normal', 'reduced'] as const;

interface Target {
	readonly text: string;
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
	readonly color: readonly [number, number, number, number];
	readonly required: number;
}

interface Measured {
	readonly text: string;
	readonly ratio: number;
	readonly required: number;
}

/** Anota los textos visibles dentro de superficies de cristal: caja, color y umbral (3:1 si es texto grande, 4,5:1 si no). */
async function glassTargets(page: Page): Promise<Target[]> {
	return page.evaluate(() => {
		const out: Target[] = [];
		const parse = (value: string): readonly [number, number, number, number] => {
			const parts = (/\(([^)]+)\)/.exec(value)?.[1] ?? '')
				.split(/[ ,/]+/)
				.filter(Boolean)
				.map(Number);
			return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
		};
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
			const parent = node.parentElement;
			const value = (node.textContent ?? '').trim();
			if (parent === null || value === '' || parent.closest('[data-surface="glass"]') === null)
				continue;
			const style = getComputedStyle(parent);
			if (style.visibility === 'hidden' || style.display === 'none') continue;
			// Texto solo para lectores de pantalla (`sr-only`: recortado o de 1 px): no se ve, no tiene contraste visual que medir.
			if (style.clipPath !== 'none' || parent.getBoundingClientRect().width <= 1) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const rect = range.getBoundingClientRect();
			if (rect.width < 2 || rect.height < 2 || rect.bottom < 0 || rect.top > innerHeight) continue;
			const size = parseFloat(style.fontSize);
			const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
			out.push({
				text: value.slice(0, 40),
				x: Math.round(rect.x),
				y: Math.round(rect.y),
				w: Math.round(rect.width),
				h: Math.round(rect.height),
				color: parse(style.color),
				required: large ? 3 : 4.5
			});
		}
		return out;
	});
}

/**
 * Espera a que acaben las transiciones y las animaciones finitas. Al cambiar de tema, el color del texto cambia al momento y
 * el fondo de un botón lo hace con transición: medir a medias mezcla el texto de un tema con el fondo del otro. El fondo
 * ambiental no termina nunca y no se espera.
 */
async function settle(page: Page): Promise<void> {
	await page.waitForFunction(() =>
		document
			.getAnimations()
			.every(
				(animation) =>
					animation.effect?.getComputedTiming().iterations === Infinity ||
					animation.playState === 'finished'
			)
	);
}

/**
 * Mueve el fondo ambiental (animaciones CSS sin fin) a una fracción de su recorrido. Solo esas: rebobinar una transición en
 * curso devolvería el fondo al del tema anterior.
 */
async function scrubAmbient(page: Page, fraction: number): Promise<void> {
	await page.evaluate((f) => {
		for (const animation of document.getAnimations()) {
			if (animation.effect?.getComputedTiming().iterations !== Infinity) continue;
			const duration = Number(animation.effect.getComputedTiming().duration ?? 0);
			animation.pause();
			animation.currentTime = duration * f;
		}
	}, fraction);
}

/** Con el texto oculto, captura el fondo y devuelve el peor contraste de cada texto contra el píxel más claro y el más oscuro. */
async function measureAt(page: Page, targets: readonly Target[]): Promise<Measured[]> {
	// La CSP del sitio (`style-src 'self'`) bloquea `addStyleTag`; el CSSOM (`style.setProperty`) sí está permitido.
	await page.evaluate(() => {
		for (const el of document.querySelectorAll(
			'[data-surface="glass"], [data-surface="glass"] *'
		)) {
			if (el instanceof HTMLElement || el instanceof SVGElement) {
				el.style.setProperty('color', 'transparent', 'important');
				el.style.setProperty('text-shadow', 'none', 'important');
			}
		}
	});
	const png = (await page.screenshot({ type: 'png' })).toString('base64');
	await page.evaluate(() => {
		for (const el of document.querySelectorAll(
			'[data-surface="glass"], [data-surface="glass"] *'
		)) {
			if (el instanceof HTMLElement || el instanceof SVGElement) {
				el.style.removeProperty('color');
				el.style.removeProperty('text-shadow');
			}
		}
	});
	return page.evaluate(
		async ({ data, boxes }) => {
			// `fetch('data:…')` lo bloquea la CSP del sitio (`connect-src`): se decodifica con `atob` y `Blob`, sin red.
			const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
			const blob = new Blob([bytes], { type: 'image/png' });
			const bitmap = await createImageBitmap(blob);
			const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
			const ctx = canvas.getContext('2d', { willReadFrequently: true });
			if (ctx === null) return [];
			ctx.drawImage(bitmap, 0, 0);
			const lin = (v: number): number => {
				const c = v / 255;
				return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
			};
			const lum = (r: number, g: number, b: number): number =>
				0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
			const ratio = (a: number, b: number): number =>
				(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
			return boxes.map((box) => {
				const w = Math.max(1, Math.min(box.w, bitmap.width - box.x));
				const h = Math.max(1, Math.min(box.h, bitmap.height - box.y));
				const px = ctx.getImageData(Math.max(0, box.x), Math.max(0, box.y), w, h).data;
				let lo = [255, 255, 255];
				let hi = [0, 0, 0];
				let loL = 2;
				let hiL = -1;
				for (let i = 0; i < px.length; i += 4) {
					const l = lum(px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0);
					if (l < loL) {
						loL = l;
						lo = [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0];
					}
					if (l > hiL) {
						hiL = l;
						hi = [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0];
					}
				}
				const [r, g, b, a] = box.color;
				const against = (bg: number[]): number =>
					ratio(
						lum(
							a * r + (1 - a) * (bg[0] ?? 0),
							a * g + (1 - a) * (bg[1] ?? 0),
							a * b + (1 - a) * (bg[2] ?? 0)
						),
						lum(bg[0] ?? 0, bg[1] ?? 0, bg[2] ?? 0)
					);
				return {
					text: box.text,
					ratio: Math.min(against(lo), against(hi)),
					required: box.required
				};
			});
		},
		{ data: png, boxes: targets }
	);
}

/** Mide una página en un tema y en tres puntos del fondo ambiental; devuelve el peor caso de cada texto. */
async function worstOf(page: Page, theme: 'light' | 'dark'): Promise<Measured[]> {
	await emulate(page, { colorScheme: theme });
	await settle(page);
	const targets = await glassTargets(page);
	const worst = new Map<string, Measured>();
	for (const fraction of [0, 0.5, 1]) {
		await scrubAmbient(page, fraction);
		for (const sample of await measureAt(page, targets)) {
			const known = worst.get(sample.text);
			if (known === undefined || sample.ratio < known.ratio) worst.set(sample.text, sample);
		}
	}
	return [...worst.values()];
}

function report(testInfo: TestInfo, label: string, samples: readonly Measured[]): string[] {
	const failing = samples.filter((s) => s.ratio < s.required);
	const min = samples.reduce((m, s) => Math.min(m, s.ratio / s.required), Infinity);
	testInfo.annotations.push({
		type: 'contraste',
		description: `${label}: ${String(samples.length)} textos, peor ${min.toFixed(2)}× su umbral`
	});
	return failing.map((s) => `${s.text} → ${s.ratio.toFixed(2)}:1 (mín. ${String(s.required)}:1)`);
}

test.describe('contraste compuesto sobre el cristal (T462)', () => {
	test.skip(
		({ browserName }) => browserName !== 'chromium',
		'la captura de píxeles es de Chromium'
	);
	test.use({ viewport: { width: 1280, height: 1800 } });

	for (const route of ['/', '/precios', '/apps/secretario']) {
		for (const theme of ['light', 'dark'] as const) {
			for (const effects of EFFECTS) {
				test(`@UX-16 ${route} en ${theme} (${effects}): texto del cristal con contraste AA`, async ({
					page
				}, testInfo) => {
					if (effects === 'reduced') await emulateReducedTransparency(page, testInfo);
					await page.goto(route);
					const samples = await worstOf(page, theme);
					expect(samples.length, 'debe haber texto sobre cristal (cabecera y pie)').toBeGreaterThan(
						0
					);
					// El bloque de la portada (`LandingHero`) también es cristal: su texto tiene que estar entre lo medido.
					if (route === '/') {
						expect(samples.map((sample) => sample.text)).toContain('Cuenta Mardomingo');
						expect(samples.map((sample) => sample.text)).toContain(
							'Sin suscripciones · Sin permanencia · Un'
						);
					}
					const failing = report(testInfo, `${route} ${theme} ${effects}`, samples);
					recordUx(
						testInfo,
						'contraste-compuesto',
						failing.length === 0 ? 'comprobado' : 'pendiente',
						failing.join('; ')
					);
					expect(failing, 'textos por debajo del umbral AA sobre el fondo compuesto').toEqual([]);
				});
			}
		}
	}

	test.describe('con sesión', () => {
		test.use({ storageState: 'e2e/.auth/user.json' });
		for (const theme of ['light', 'dark'] as const) {
			for (const effects of EFFECTS) {
				test(`@UX-16 /panel en ${theme} (${effects}): saldo, cabecera y pie con contraste AA`, async ({
					page
				}, testInfo) => {
					if (effects === 'reduced') await emulateReducedTransparency(page, testInfo);
					await page.goto('/panel');
					const samples = await worstOf(page, theme);
					expect(samples.length).toBeGreaterThan(0);
					// El saldo (`BalanceHero`) es cristal: su etiqueta tiene que estar entre lo medido.
					expect(samples.map((sample) => sample.text)).toContain('Tu saldo');
					const failing = report(testInfo, `/panel ${theme} ${effects}`, samples);
					recordUx(
						testInfo,
						'contraste-compuesto',
						failing.length === 0 ? 'comprobado' : 'pendiente',
						failing.join('; ')
					);
					expect(failing, 'textos por debajo del umbral AA sobre el fondo compuesto').toEqual([]);
				});
			}
		}
	});
});
