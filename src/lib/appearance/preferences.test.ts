import { describe, expect, it } from 'vitest';
import {
	appearanceAttributes,
	appearanceFromCookies,
	DEFAULT_APPEARANCE,
	safeInternalPath
} from './preferences';

function jar(values: Readonly<Record<string, string>>): (name: string) => string | undefined {
	return (name) => values[name];
}

describe('appearanceFromCookies', () => {
	it('sin cookies, tema del sistema', () => {
		expect(appearanceFromCookies(jar({}))).toEqual(DEFAULT_APPEARANCE);
	});

	it('lee tema claro u oscuro', () => {
		expect(appearanceFromCookies(jar({ mdm_theme: 'dark' }))).toEqual({ theme: 'dark' });
	});

	it('la cookie retirada de efectos ya no se lee', () => {
		expect(appearanceFromCookies(jar({ mdm_effects: 'reduced' }))).toEqual(DEFAULT_APPEARANCE);
	});

	it('un valor inválido se ignora', () => {
		expect(appearanceFromCookies(jar({ mdm_theme: 'verde' }))).toEqual(DEFAULT_APPEARANCE);
	});
});

describe('appearanceAttributes', () => {
	it('el tema del sistema no añade atributos', () => {
		expect(appearanceAttributes(DEFAULT_APPEARANCE)).toBe('');
	});

	it('pinta data-theme solo cuando hay preferencia', () => {
		expect(appearanceAttributes({ theme: 'light' })).toBe('data-theme="light"');
	});
});

describe('safeInternalPath', () => {
	it('deja pasar rutas internas con su query', () => {
		expect(safeInternalPath('/panel/movimientos?pagina=2')).toBe('/panel/movimientos?pagina=2');
	});

	it('cualquier otra cosa vuelve al inicio', () => {
		expect(safeInternalPath('https://evil.example')).toBe('/');
		expect(safeInternalPath('//evil.example')).toBe('/');
		expect(safeInternalPath('/\\evil.example')).toBe('/');
		expect(safeInternalPath('panel')).toBe('/');
		expect(safeInternalPath(null)).toBe('/');
		expect(safeInternalPath(undefined)).toBe('/');
	});
});
