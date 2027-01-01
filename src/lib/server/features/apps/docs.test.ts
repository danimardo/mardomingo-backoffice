// Coherencia de la documentación con el formato (spec 005, IM-FR-07, IM-FR-30): los ejemplos del repositorio son válidos y la guía
// nombra todos los campos del JSON Schema, así que no puede desfasarse sin que falle un test.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SECRETARIO_OPERATIONS } from './defaults';
import { appFileJsonSchema } from './domain/app-file/json-schema';
import { parseAppFileText } from './domain/app-file/parse';
import { isSpeechModel } from './domain/operation-model';

const DOCS = join(process.cwd(), 'docs', 'apps');
const EXAMPLES = join(DOCS, 'ejemplos');

function entriesOf(value: unknown): [string, unknown][] {
	return value !== null && typeof value === 'object' ? Object.entries(value) : [];
}

function propertyNames(value: unknown, found = new Set<string>()): Set<string> {
	if (Array.isArray(value)) {
		for (const item of value) propertyNames(item, found);
	} else {
		for (const [key, child] of entriesOf(value)) {
			if (key === 'properties') {
				for (const [name] of entriesOf(child)) found.add(name);
			}
			propertyNames(child, found);
		}
	}
	return found;
}

describe('[BE-FR-101/CA2] ejemplos de ficheros de aplicación', () => {
	const files = readdirSync(EXAMPLES).filter((name) => name.endsWith('.app.json'));

	it('hay al menos el mínimo, el de voz y el de secretario', () => {
		expect(files).toEqual(
			expect.arrayContaining([
				'minima.app.json',
				'voz-y-transcripcion.app.json',
				'secretario.app.json'
			])
		);
	});

	it.each(files)('%s se lee sin errores con el importador', (name) => {
		const parsed = parseAppFileText(readFileSync(join(EXAMPLES, name), 'utf8'));
		expect(parsed.ok ? [] : parsed.issues).toEqual([]);
		expect(parsed.ok).toBe(true);
	});

	it.each(files)('%s propone modelos de voz en sus operaciones de voz', (name) => {
		const parsed = parseAppFileText(readFileSync(join(EXAMPLES, name), 'utf8'));
		if (!parsed.ok) throw new Error(`${name} no es válido`);
		const models = parsed.file.operations
			.filter((op) => op.kind === 'speech')
			.flatMap((op) => op.proposal?.model ?? []);
		expect(models.filter((model) => !isSpeechModel(model))).toEqual([]);
	});

	it('secretario.app.json contiene las operaciones sembradas más describe_prompt y describe_snippet', () => {
		const parsed = parseAppFileText(readFileSync(join(EXAMPLES, 'secretario.app.json'), 'utf8'));
		if (!parsed.ok) throw new Error('secretario.app.json no es válido');
		const keys = parsed.file.operations.map((operation) => operation.key);
		expect(keys).toEqual(expect.arrayContaining(SECRETARIO_OPERATIONS.map((op) => op.key)));
		expect(keys).toEqual(expect.arrayContaining(['describe_prompt', 'describe_snippet']));
		const describePrompt = parsed.file.operations.find((op) => op.key === 'describe_prompt');
		expect(describePrompt).toMatchObject({
			kind: 'chat',
			mode: 'libre',
			temperature_milli: 300,
			max_output_tokens: 80,
			limits: { max_text_chars: 4000 },
			proposal: { max_cost_micro: 500_000 }
		});
	});
});

describe('[BE-FR-101/CA2] guía del fichero de aplicación', () => {
	const guide = readFileSync(join(DOCS, 'guia-fichero-aplicacion.md'), 'utf8');

	it('menciona todos los campos del JSON Schema', () => {
		const missing = [...propertyNames(appFileJsonSchema())].filter((name) => !guide.includes(name));
		expect(missing).toEqual([]);
	});

	it('declara la versión del formato y el factor de créditos', () => {
		expect(guide).toContain('versión 1');
		expect(guide).toContain('1 000 000');
	});
});
