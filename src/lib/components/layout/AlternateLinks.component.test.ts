// Referencias entre versiones de una página pública (BE-FR-118), con idiomas inyectados.
import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import AlternateLinks from './AlternateLinks.svelte';

const links = [
	{ hreflang: 'es', href: 'https://x.test/precios' },
	{ hreflang: 'fr', href: 'https://x.test/fr/precios' },
	{ hreflang: 'x-default', href: 'https://x.test/en/precios' }
];

function headLinks(): (string | null)[][] {
	return [...document.head.querySelectorAll('link')].map((link) => [
		link.getAttribute('rel'),
		link.getAttribute('hreflang'),
		link.getAttribute('href')
	]);
}

describe('[BE-FR-118] AlternateLinks', () => {
	it('publica el canónico propio y cada versión', () => {
		render(AlternateLinks, { props: { links, locale: 'fr' } });

		expect(headLinks()).toStrictEqual([
			['canonical', null, 'https://x.test/fr/precios'],
			['alternate', 'es', 'https://x.test/precios'],
			['alternate', 'fr', 'https://x.test/fr/precios'],
			['alternate', 'x-default', 'https://x.test/en/precios']
		]);
	});

	it('sin versiones (un solo idioma activo) no añade nada', () => {
		render(AlternateLinks, { props: { links: [], locale: 'es' } });

		expect(headLinks()).toStrictEqual([]);
	});
});
