// Preferencias de apariencia (UX-TEMA; contracts/web-routes.md W16). Viven en la cookie del tema, `Path=/`, que valida
// Zod en el servidor: un valor inválido se ignora y cuenta como «sistema». Los efectos (cristal y movimiento) no tienen
// ajuste propio: los gobiernan las preferencias del dispositivo (DS-11, ADR 0009).
import * as z from 'zod';

export const THEME_COOKIE = 'mdm_theme';

export const themeSchema = z.enum(['system', 'light', 'dark']);

export type Theme = z.infer<typeof themeSchema>;

export interface Appearance {
	readonly theme: Theme;
}

export const DEFAULT_APPEARANCE: Appearance = Object.freeze({ theme: 'system' });

/** Lee las cookies. Sin cookie o con valor inválido, el valor por defecto. */
export function appearanceFromCookies(read: (name: string) => string | undefined): Appearance {
	const theme = z.enum(['light', 'dark']).safeParse(read(THEME_COOKIE));
	return { theme: theme.success ? theme.data : 'system' };
}

/** Atributos de `<html>` para pintar la apariencia desde el servidor (sin destello). */
export function appearanceAttributes(appearance: Appearance): string {
	const attributes: string[] = [];
	if (appearance.theme !== 'system') attributes.push(`data-theme="${appearance.theme}"`);
	return attributes.join(' ');
}

/** Ruta interna para volver tras un envío. Cualquier otra cosa (URL externa, `//`, barras invertidas) va a `/`. */
export function safeInternalPath(value: string | null | undefined): string {
	if (value === undefined || value === null) return '/';
	if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
	return value;
}
