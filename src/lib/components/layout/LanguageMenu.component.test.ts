import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import LanguageMenu from './LanguageMenu.svelte';

const props = {
	current: 'es',
	languages: [
		{ code: 'es', name: 'Español' },
		{ code: 'en', name: 'English' }
	],
	redirectTo: '/precios?x=1'
};

describe('LanguageMenu (ID-FR-004)', () => {
	it('envía a la acción de idioma y conserva la página de retorno', () => {
		const { container } = render(LanguageMenu, { props });

		expect(container.querySelector('form')?.getAttribute('action')).toBe('/preferencias?/idioma');
		expect(container.querySelector('input[name="redirectTo"]')?.getAttribute('value')).toBe(
			'/precios?x=1'
		);
	});

	it('cada idioma va en su lengua, la declara y el actual se marca', () => {
		const { container } = render(LanguageMenu, { props });

		const buttons = [...container.querySelectorAll('button')];
		expect(buttons.map((button) => [button.textContent.trim(), button.lang, button.value])).toEqual(
			[
				['Español', 'es', 'es'],
				['English', 'en', 'en']
			]
		);
		expect(buttons.map((button) => button.getAttribute('aria-current'))).toEqual(['true', null]);
		expect(container.querySelector('summary')?.textContent).toContain('Español');
	});

	it('avisa de que cambiar vacía los formularios', () => {
		render(LanguageMenu, { props });

		expect(
			screen.getByText('Al cambiar de idioma se vacían los formularios de esta página.')
		).toBeTruthy();
	});
});
