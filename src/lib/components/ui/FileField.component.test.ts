import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import FileField from './FileField.svelte';

describe('FileField', () => {
	it('es un campo de fichero nativo con etiqueta visible y tipos aceptados', () => {
		render(FileField, {
			props: { id: 'fichero', name: 'fichero', label: 'Fichero JSON', accept: '.json' }
		});

		const field = screen.getByLabelText('Fichero JSON');
		expect(field.tagName).toBe('INPUT');
		expect(field.getAttribute('type')).toBe('file');
		expect(field.getAttribute('name')).toBe('fichero');
		expect(field.getAttribute('accept')).toBe('.json');
	});

	it('la ayuda y el error se enlazan con aria-describedby y el error marca aria-invalid', () => {
		const { unmount } = render(FileField, {
			props: { id: 'a', name: 'a', label: 'A', hint: 'Hasta 256 KB' }
		});
		const sinError = screen.getByLabelText('A');
		expect(sinError.getAttribute('aria-invalid')).toBeNull();
		expect(sinError.getAttribute('aria-describedby')).toBe('a-hint');
		unmount();

		render(FileField, { props: { id: 'b', name: 'b', label: 'B', hint: 'Ayuda', error: 'Mal' } });
		const conError = screen.getByLabelText('B');
		expect(conError.getAttribute('aria-invalid')).toBe('true');
		expect(conError.getAttribute('aria-describedby')).toBe('b-hint b-error');
		expect(document.getElementById('b-error')?.textContent).toContain('Mal');
	});

	it('marca el campo como obligatorio o desactivado', () => {
		render(FileField, {
			props: { id: 'c', name: 'c', label: 'C', required: true, disabled: true }
		});

		const field = screen.getByLabelText(/C/);
		expect(field.hasAttribute('required')).toBe(true);
		expect(field.hasAttribute('disabled')).toBe(true);
	});
});
