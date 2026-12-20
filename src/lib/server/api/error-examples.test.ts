// Los ejemplos de error publicados (`docs/api/ejemplos-errores.json`) coinciden con lo que produce la API y cumplen el esquema
// `ApiError` del OpenAPI (spec 002, T047). Si falla la igualdad con el fichero, se regenera con `pnpm docs:api`.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '$lib/server/shared/errors';
import { AI_ERROR_CODES, ERROR_EXAMPLES, errorExamplesDocument } from './error-examples';
import { apiErrorSchema } from './openapi';

const PUBLISHED = join(process.cwd(), 'docs', 'api', 'ejemplos-errores.json');
const TARGET = join(process.cwd(), 'node_modules', '.cache', 'docs-api', 'request.json');

describe('ejemplos de error de /ai/*', () => {
	it('cada código de /ai/* tiene al menos un ejemplo, y ninguno es de un código desconocido', () => {
		const covered = new Set(ERROR_EXAMPLES.map((example) => example.code));
		for (const code of AI_ERROR_CODES) expect(covered.has(code)).toBe(true);
		for (const example of ERROR_EXAMPLES) expect(AI_ERROR_CODES).toContain(example.code);
	});

	it('cada cuerpo cumple el esquema ApiError y el estado es el del código', () => {
		for (const example of errorExamplesDocument().examples) {
			expect(apiErrorSchema.safeParse(example.body).success).toBe(true);
			expect(example.status).toBe(ERROR_CODES[example.code]);
			expect(example.body.error.code).toBe(example.code);
		}
	});

	it('los transitorios con Retry-After llevan retryAfterSeconds en los detalles', () => {
		for (const example of errorExamplesDocument().examples) {
			if (example.headers?.['Retry-After'] === undefined) continue;
			expect(example.body.error.details).toMatchObject({
				retryAfterSeconds: Number(example.headers['Retry-After'])
			});
		}
	});

	it('ningún ejemplo nombra al proveedor ni el modelo', () => {
		const text = JSON.stringify(errorExamplesDocument());
		for (const word of ['gemini', 'openai', 'openrouter', 'mistral', 'voxtral']) {
			expect(text.toLowerCase()).not.toContain(word);
		}
	});

	it.runIf(existsSync(TARGET))('vuelca los ejemplos a la carpeta temporal del script', () => {
		writeFileSync(
			join(process.cwd(), 'node_modules', '.cache', 'docs-api', 'ejemplos-errores.json'),
			JSON.stringify(errorExamplesDocument(), null, 2) + '\n',
			'utf8'
		);
		expect(true).toBe(true);
	});

	it.skipIf(existsSync(TARGET))('el fichero publicado coincide con los ejemplos del código', () => {
		expect(JSON.parse(readFileSync(PUBLISHED, 'utf8'))).toEqual(errorExamplesDocument());
	});
});
