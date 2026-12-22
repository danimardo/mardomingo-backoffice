import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import Checkbox from './Checkbox.svelte';

function label(text: string) {
	return createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));
}

describe('Checkbox', () => {
	it('sale sin marcar, sin obligatoriedad y sin error, con el texto como etiqueta', () => {
		render(Checkbox, {
			props: { id: 'acepto', name: 'acceptTerms', children: label('Acepto los términos') }
		});

		const box = screen.getByRole('checkbox', { name: 'Acepto los términos' });
		expect(box).toHaveProperty('checked', false);
		expect(box.hasAttribute('required')).toBe(false);
		expect(box.getAttribute('aria-invalid')).toBeNull();
		expect(box.getAttribute('aria-describedby')).toBeNull();
		expect(document.getElementById('acepto-error')).toBeNull();
	});

	it('con error, lo enlaza por aria-describedby y marca el campo como inválido', () => {
		render(Checkbox, {
			props: {
				id: 'acepto',
				name: 'acceptTerms',
				required: true,
				error: 'Debes aceptarlo para continuar.',
				children: label('Acepto')
			}
		});

		const box = screen.getByRole('checkbox', { name: 'Acepto' });
		expect(box.hasAttribute('required')).toBe(true);
		expect(box.getAttribute('aria-invalid')).toBe('true');
		expect(box.getAttribute('aria-describedby')).toBe('acepto-error');
		expect(document.getElementById('acepto-error')?.textContent).toBe(
			'Debes aceptarlo para continuar.'
		);
	});
});

describe('Checkbox: aspecto con el color de marca (RD-FR-05) [UX-20]', () => {
	const source = readFileSync('src/lib/components/ui/Checkbox.svelte', 'utf-8');

	it('dibuja la casilla con CSS, sin icono, y la rellena con el color de marca al marcarse', () => {
		expect(source).toContain('appearance: none');
		expect(source).toContain('input::after');
		expect(source).toMatch(/input:checked \{[^}]*var\(--interactive-primary\)/);
		expect(source).toContain('var(--color-on-primary)');
		expect(source).not.toContain('<Icon name="check"');
	});

	it('tiene foco visible y un caso de colores forzados', () => {
		expect(source).toContain(':focus-visible');
		expect(source).toContain('forced-colors: active');
	});
});
