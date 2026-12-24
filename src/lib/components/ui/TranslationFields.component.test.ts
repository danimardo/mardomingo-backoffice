import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import TranslationFields from './TranslationFields.svelte';

const FIELDS = [{ key: 'name', label: 'Nombre', maxlength: 100 }];

describe('TranslationFields (ID-FR-021)', () => {
	it('ofrece un bloque plegado por cada idioma distinto del español, con su idioma marcado', () => {
		const { container } = render(TranslationFields, {
			props: { idPrefix: 't', fields: FIELDS, values: {} }
		});

		const summaries = [...container.querySelectorAll('summary')];
		expect(summaries.map((node) => node.getAttribute('lang'))).toEqual([
			'en',
			'fr',
			'de',
			'it',
			'pt',
			'hi'
		]);
		expect(container.querySelector('details[open]')).toBeNull();
	});

	it('rellena lo guardado y nombra cada campo por idioma', () => {
		const { container } = render(TranslationFields, {
			props: { idPrefix: 't', fields: FIELDS, values: { en: { name: 'Name' } } }
		});

		const input = container.querySelector('input[name="tr.en.name"]');
		expect(input?.getAttribute('lang')).toBe('en');
		expect(input).toHaveProperty('value', 'Name');
	});
});
