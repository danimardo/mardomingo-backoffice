// Iconos de la aplicación: se sirven desde el propio dominio (`img-src 'self'`), la portada los enlaza y el SVG usa el verde
// de los botones y el blanco de los tokens (un favicon no puede leer las variables CSS).
import { readFileSync } from 'node:fs';
import { describe, expect, inject, it } from 'vitest';
import { send } from './client';

const baseUrl = inject('httpBaseUrl');
const webHost = `localhost:${new URL(baseUrl).port}`;

// El servidor de estáticos de adapter-node no pone `Content-Type` a `.ico`; el navegador lo reconoce por su contenido.
const ICONS = [
	{ path: '/favicon.svg', type: 'image/svg+xml' },
	{ path: '/favicon.ico', type: '' },
	{ path: '/apple-touch-icon.png', type: 'image/png' }
] as const;

describe('favicon', () => {
	it.each(ICONS)('$path responde 200', async ({ path, type }) => {
		const result = await send(baseUrl, path, { host: webHost });

		expect(result.status).toBe(200);
		expect(result.headers['content-type'] ?? '').toBe(type);
	});

	it('la portada enlaza los tres iconos', async () => {
		const result = await send(baseUrl, '/', { host: webHost, headers: { accept: 'text/html' } });

		for (const { path } of ICONS) expect(result.text).toContain(path);
	});

	it('el SVG usa el verde de los botones de los tokens', () => {
		const tokens = readFileSync('src/lib/design-system/tokens.css', 'utf-8');
		const green = /--primary-600:\s*(#[0-9a-f]{6});/.exec(tokens)?.[1];

		expect(readFileSync('static/favicon.svg', 'utf-8')).toContain(`fill="${String(green)}"`);
	});
});
