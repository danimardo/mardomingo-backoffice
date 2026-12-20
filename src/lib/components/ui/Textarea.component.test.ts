import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Textarea from './Textarea.svelte';

describe('Textarea', () => {
	it('asocia la etiqueta visible al campo multilínea', () => {
		render(Textarea, { props: { id: 'texto', name: 'texto', label: 'Contenido' } });

		const field = screen.getByLabelText('Contenido');
		expect(field.tagName).toBe('TEXTAREA');
		expect(field.getAttribute('id')).toBe('texto');
		expect(field.getAttribute('name')).toBe('texto');
	});

	it('conserva el valor escrito y respeta las líneas de partida', () => {
		render(Textarea, {
			props: { id: 'datos', name: 'datos', label: 'JSON', value: '{"a":1}', rows: 16 }
		});

		const field = screen.getByLabelText('JSON');
		expect(field).toHaveValue('{"a":1}');
		expect(field.getAttribute('rows')).toBe('16');
	});

	it('el error se enlaza con aria-describedby y marca aria-invalid', () => {
		render(Textarea, {
			props: { id: 'datos', name: 'datos', label: 'JSON', error: 'No es un JSON válido.' }
		});

		const field = screen.getByLabelText('JSON');
		expect(field.getAttribute('aria-invalid')).toBe('true');
		expect(field.getAttribute('aria-describedby')).toBe('datos-error');
		expect(document.getElementById('datos-error')?.textContent).toContain('No es un JSON válido.');
	});

	it('la ayuda sigue enlazada cuando hay error y no hay aria-invalid sin él', () => {
		const { unmount } = render(Textarea, {
			props: { id: 'a', name: 'a', label: 'A', hint: 'Ayuda' }
		});
		const sinError = screen.getByLabelText('A');
		expect(sinError.getAttribute('aria-invalid')).toBeNull();
		expect(sinError.getAttribute('aria-describedby')).toBe('a-hint');
		unmount();

		render(Textarea, { props: { id: 'b', name: 'b', label: 'B', hint: 'Ayuda', error: 'Mal' } });
		expect(screen.getByLabelText('B').getAttribute('aria-describedby')).toBe('b-hint b-error');
	});

	it('marca el campo como obligatorio y aplica la anchura pedida', () => {
		const { container } = render(Textarea, {
			props: { id: 'c', name: 'c', label: 'C', required: true, width: 'medium' }
		});

		expect(screen.getByLabelText(/C/).hasAttribute('required')).toBe(true);
		expect(container.querySelector('.field.medium')).not.toBeNull();
	});
});
