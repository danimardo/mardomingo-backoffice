import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import TextField from './TextField.svelte';

describe('TextField', () => {
	it('asocia la etiqueta visible al campo', () => {
		render(TextField, {
			props: { id: 'email', name: 'email', label: 'Correo electrónico', type: 'email' }
		});

		const input = screen.getByLabelText('Correo electrónico');
		expect(input.getAttribute('id')).toBe('email');
		expect(input.getAttribute('type')).toBe('email');
	});

	it('admite el tipo date para filtros por fecha (control nativo del navegador)', () => {
		render(TextField, {
			props: { id: 'desde', name: 'desde', label: 'Desde', type: 'date', width: 'medium' }
		});

		expect(screen.getByLabelText('Desde').getAttribute('type')).toBe('date');
	});

	it('el error se enlaza con aria-describedby y marca aria-invalid', () => {
		render(TextField, {
			props: { id: 'email', name: 'email', label: 'Correo', error: 'Revisa este campo.' }
		});

		const input = screen.getByLabelText('Correo');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		const describedBy = input.getAttribute('aria-describedby');
		expect(describedBy).toBe('email-error');
		expect(document.getElementById(String(describedBy))?.textContent).toContain(
			'Revisa este campo.'
		);
	});

	it('sin error, la ayuda se enlaza y no hay aria-invalid', () => {
		render(TextField, {
			props: { id: 'nombre', name: 'nombre', label: 'Nombre', hint: 'Como aparece en tus facturas' }
		});

		const input = screen.getByLabelText('Nombre');
		expect(input.getAttribute('aria-invalid')).toBeNull();
		expect(input.getAttribute('aria-describedby')).toBe('nombre-hint');
	});

	it('pasa la longitud máxima al navegador solo si se indica (C-55)', () => {
		render(TextField, { props: { id: 'motivo', name: 'motivo', label: 'Motivo', maxlength: 500 } });
		render(TextField, { props: { id: 'nombre', name: 'nombre', label: 'Nombre' } });

		expect(screen.getByLabelText('Motivo').getAttribute('maxlength')).toBe('500');
		expect(screen.getByLabelText('Nombre').getAttribute('maxlength')).toBeNull();
	});

	it('pasa el autocompletado al navegador', () => {
		render(TextField, {
			props: {
				id: 'pass',
				name: 'password',
				label: 'Contraseña',
				type: 'password',
				autocomplete: 'current-password'
			}
		});

		expect(screen.getByLabelText('Contraseña').getAttribute('autocomplete')).toBe(
			'current-password'
		);
	});

	it('con error conserva la ayuda y el campo se describe con las dos (UXEF FORM-006)', () => {
		render(TextField, {
			props: {
				id: 'cp',
				name: 'cp',
				label: 'Código postal',
				hint: '5 cifras',
				error: 'Revisa el código'
			}
		});

		const input = screen.getByLabelText('Código postal');
		expect(screen.getByText('5 cifras')).toBeTruthy();
		expect(screen.getByText('Revisa el código')).toBeTruthy();
		expect(input.getAttribute('aria-describedby')).toBe('cp-hint cp-error');
		expect(input.getAttribute('aria-invalid')).toBe('true');
	});

	it('pasa inputmode al navegador solo si se indica (UXEF FORM-008)', () => {
		render(TextField, {
			props: { id: 'cantidad', name: 'cantidad', label: 'Cantidad', inputmode: 'decimal' }
		});
		render(TextField, { props: { id: 'nota', name: 'nota', label: 'Nota' } });

		expect(screen.getByLabelText('Cantidad').getAttribute('inputmode')).toBe('decimal');
		expect(screen.getByLabelText('Nota').getAttribute('inputmode')).toBeNull();
	});

	it('limita la anchura de los campos cortos y deja el resto a todo el ancho (UXEF FORM-004)', () => {
		const { container } = render(TextField, {
			props: { id: 'cp', name: 'cp', label: 'Código postal', width: 'short' }
		});
		expect(container.querySelector('.field')?.classList.contains('short')).toBe(true);

		const other = render(TextField, { props: { id: 'n', name: 'n', label: 'Nombre' } });
		expect(other.container.querySelector('.field')?.classList.contains('full')).toBe(true);
	});
});
