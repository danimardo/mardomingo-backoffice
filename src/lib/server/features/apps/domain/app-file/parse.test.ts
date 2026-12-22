// Lectura del texto del fichero (spec 005, IM-FR-05 a IM-FR-08): JSON roto y errores de formato con un motivo de rechazo.
import { describe, expect, it } from 'vitest';
import { parseAppFileText } from './parse';

function valid(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		format_version: 1,
		app: {
			slug: 'mi-app',
			name: 'Mi app',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } }
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations: [],
		...overrides
	};
}

function operation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		key: 'a',
		name: 'A',
		kind: 'chat',
		max_output_tokens: 10,
		timeout_ms: 1000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		...overrides
	};
}

function parse(value: unknown) {
	return parseAppFileText(JSON.stringify(value));
}

describe('[BE-FR-101/CA1] parseAppFileText', () => {
	it('acepta un fichero válido', () => {
		const result = parse(valid());
		expect(result.ok).toBe(true);
	});

	it.each([
		['texto que no es JSON', '{ esto no es json'],
		['texto vacío', ''],
		['solo espacios', '   ']
	])('rechaza %s como JSON no válido, sin copiar el texto en el error', (_label, text) => {
		const result = parseAppFileText(text);
		expect(result).toEqual({
			ok: false,
			reason: 'invalid_json',
			issues: [{ path: '', code: 'invalid_json' }]
		});
	});

	it('ignora el BOM inicial de UTF-8', () => {
		expect(parseAppFileText(`\uFEFF${JSON.stringify(valid())}`).ok).toBe(true);
	});

	it.each([
		['campo desconocido', valid({ extra: 1 }), 'unknown_field'],
		['versión distinta de 1', valid({ format_version: 2 }), 'format_version'],
		[
			'clave de operación repetida',
			valid({ operations: [operation(), operation()] }),
			'duplicate_key'
		],
		[
			'modo plantilla',
			valid({ operations: [operation({ mode: 'plantilla' })] }),
			'mode_unsupported'
		],
		['otro error de formato', valid({ operations: 'no' }), 'invalid']
	])('rechaza %s con el motivo `%s`', (_label, value, reason) => {
		const result = parse(value);
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.reason).toBe(reason);
			expect(result.issues.length).toBeGreaterThan(0);
		}
	});

	it('si hay varios problemas, el motivo es el más específico y las incidencias salen todas', () => {
		const result = parse(valid({ format_version: 2, extra: 1 }));
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.reason).toBe('format_version');
			expect(result.issues.map((issue) => issue.code).sort()).toEqual([
				'format_version',
				'unknown_field'
			]);
		}
	});
});
