// Las ayudas que ven las personas usuarias no hablan de márgenes, costes ni proveedores, en ningún idioma (spec 011,
// AY-FR-006; D2). Las de administración (`admin_help_*`) sí pueden.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PROVIDERS = /openrouter|mistral|gemini|openai|voxtral/iu;

const TERMS: Readonly<Record<string, RegExp>> = Object.freeze({
	es: /margen|márgenes|\bcostes?\b|\bcostos?\b|proveedor/iu,
	en: /\bmargins?\b|\bcosts?\b|provider|supplier/iu,
	fr: /\bmarges?\b|\bcoûts?\b|fournisseur|prestataire/iu,
	de: /\bmargen?\b|\bkosten\b|anbieter|lieferant/iu,
	it: /margin[ei]\b|\bcost[oi]\b|fornitor/iu,
	pt: /\bmargem\b|\bmargens\b|\bcustos?\b|fornecedor/iu,
	hi: /मार्जिन|लागत|प्रदाता|आपूर्तिकर्ता/u
});

function userHelp(language: string): readonly (readonly [string, string])[] {
	const messages: unknown = JSON.parse(readFileSync(`messages/${language}.json`, 'utf8'));
	if (typeof messages !== 'object' || messages === null) return [];
	return Object.entries(messages).flatMap(([key, value]) =>
		key.startsWith('help_') && typeof value === 'string' ? [[key, value] as const] : []
	);
}

describe('redacción de las ayudas de usuario [BE-FR-127/CA5]', () => {
	it.each(Object.keys(TERMS))('en %s no mencionan márgenes, costes ni proveedores', (language) => {
		const entries = userHelp(language);
		const forbidden = TERMS[language];

		expect(entries.length).toBeGreaterThan(20);
		expect(
			entries.filter(([, text]) => PROVIDERS.test(text) || forbidden?.test(text) === true)
		).toEqual([]);
	});
});
