// LegalDocument (rediseño 004, T054): superficie opaca, `h1`, versión y el HTML del documento.
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import LegalDocument from './LegalDocument.svelte';

const props = {
	title: 'Términos de uso',
	version: '1',
	publishedOn: '2026-10-25',
	contentHtml: '<p><strong>Objeto.</strong> Texto.</p>'
};

describe('LegalDocument', () => {
	it('es un artículo opaco con título, versión y contenido', () => {
		const { container } = render(LegalDocument, { props });

		expect(screen.getByRole('article')).toBeTruthy();
		expect(screen.getByRole('heading', { level: 1, name: 'Términos de uso' })).toBeTruthy();
		expect(screen.getByText(/2026-10-25/)).toBeTruthy();
		expect(screen.getByText('Objeto.')).toBeTruthy();
		expect(container.querySelector('[data-surface="glass"]')).toBeNull();
	});

	it('admite contenido propio de la pantalla dentro de la misma tarjeta', () => {
		const children = createRawSnippet(() => ({ render: () => '<p>Lista de cookies</p>' }));
		render(LegalDocument, { props: { ...props, children } });

		expect(screen.getByRole('article').textContent).toContain('Lista de cookies');
	});

	it('fuera del español avisa de qué texto vincula, enlaza a él y marca el idioma del contenido', () => {
		const { container } = render(LegalDocument, {
			props: { ...props, contentLang: 'en', bindingHref: '/terminos?idioma=es' }
		});

		expect(screen.getByRole('link').getAttribute('href')).toBe('/terminos?idioma=es');
		expect(container.querySelector('.content')?.getAttribute('lang')).toBe('en');
	});

	it('en español no hay aviso ni enlace', () => {
		const { container } = render(LegalDocument, { props });

		expect(screen.queryByRole('link')).toBeNull();
		expect(container.querySelector('.content')?.getAttribute('lang')).toBe('es');
	});
});
