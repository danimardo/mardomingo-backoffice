import { describe, expect, it } from 'vitest';
import {
	TRANSLATION_LOCALES,
	translatedField,
	translationInputName,
	translationsFromForm
} from './translations';

describe('translatedField (ID-FR-021)', () => {
	const translations = { en: { name: 'Name' }, de: { name: 'Name de' } };

	it('usa el idioma pedido y no marca lang', () => {
		expect(translatedField('Nombre', translations, 'name', 'de')).toEqual({
			text: 'Name de',
			lang: undefined
		});
	});

	it('cae al inglés y marca su idioma', () => {
		expect(translatedField('Nombre', translations, 'name', 'fr')).toEqual({
			text: 'Name',
			lang: 'en'
		});
	});

	it('cae al español cuando no hay inglés', () => {
		expect(translatedField('Nombre', {}, 'name', 'hi')).toEqual({ text: 'Nombre', lang: 'es' });
	});

	it('en español no mira las traducciones', () => {
		expect(translatedField('Nombre', translations, 'name', 'es')).toEqual({
			text: 'Nombre',
			lang: undefined
		});
	});
});

describe('translationsFromForm', () => {
	it('admite los seis idiomas distintos del español', () => {
		expect(TRANSLATION_LOCALES).toEqual(['en', 'fr', 'de', 'it', 'pt', 'hi']);
	});

	it('recoge lo escrito, recortado, y omite los vacíos y los campos ajenos', () => {
		const form = new FormData();
		form.set(translationInputName('en', 'name'), '  Name  ');
		form.set(translationInputName('en', 'description'), '   ');
		form.set(translationInputName('fr', 'otro'), 'x');
		form.set('tr.es.name', 'Nombre');
		expect(translationsFromForm(form, ['name', 'description'])).toEqual({ en: { name: 'Name' } });
	});
});
