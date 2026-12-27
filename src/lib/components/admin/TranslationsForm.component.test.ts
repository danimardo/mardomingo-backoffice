import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import TranslationsForm from './TranslationsForm.svelte';

const BASE = {
	action: '?/guardarTraducciones',
	scope: 'traducciones:abc',
	fields: [{ key: 'name', label: 'Nombre', maxlength: 100 }],
	values: { en: { name: 'Saved' } }
};

describe('TranslationsForm (ID-FR-021)', () => {
	it('envía los campos con el motivo, la confirmación y los datos ocultos', () => {
		const { container } = render(TranslationsForm, {
			props: { ...BASE, form: null, hidden: { anuncioId: 'ann_1' } }
		});

		expect(container.querySelector('form')?.getAttribute('action')).toBe('?/guardarTraducciones');
		expect(container.querySelector('input[name="anuncioId"]')).toHaveProperty('value', 'ann_1');
		expect(container.querySelector('input[name="tr.en.name"]')).toHaveProperty('value', 'Saved');
		expect(screen.getByRole('button', { name: 'Guardar traducciones' })).toBeTruthy();
	});

	it('tras un fallo de este formulario repinta lo escrito; si es de otro, lo guardado', () => {
		const failed = { scope: BASE.scope, written: { en: { name: 'Typed' } } };
		const own = render(TranslationsForm, { props: { ...BASE, form: failed } });
		expect(own.container.querySelector('input[name="tr.en.name"]')).toHaveProperty(
			'value',
			'Typed'
		);
		own.unmount();

		const other = render(TranslationsForm, {
			props: { ...BASE, form: { ...failed, scope: 'otro' } }
		});
		expect(other.container.querySelector('input[name="tr.en.name"]')).toHaveProperty(
			'value',
			'Saved'
		);
	});
});
