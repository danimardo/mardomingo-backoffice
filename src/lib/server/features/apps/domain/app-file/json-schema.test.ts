// JSON Schema del fichero de aplicación (spec 005, IM-FR-28): se genera del mismo Zod que valida, así que no puede desfasarse.
import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';
import { FORMAT_VERSION } from './format';
import { appFileJsonSchema } from './json-schema';

type Node = Record<string, unknown>;

function isNode(value: unknown): value is Node {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Estrecha un valor del esquema a un nodo (objeto); falla el test si no lo es. */
function node(value: unknown): Node {
	if (!isNode(value)) throw new Error('se esperaba un nodo del JSON Schema');
	return value;
}

function objectsOf(value: unknown, found: Node[] = []): Node[] {
	if (Array.isArray(value)) {
		for (const item of value) objectsOf(item, found);
	} else if (isNode(value)) {
		if (value.type === 'object' && value.properties !== undefined) found.push(value);
		for (const child of Object.values(value)) objectsOf(child, found);
	}
	return found;
}

describe('appFileJsonSchema', () => {
	const schema = appFileJsonSchema();
	const properties = node(schema.properties);
	const operation = node(node(properties.operations).items);
	const operationProperties = node(operation.properties);

	it('declara el borrador y la versión del formato', () => {
		expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
		expect(node(properties.format_version)).toMatchObject({ type: 'integer' });
		expect(schema.title).toContain(String(FORMAT_VERSION));
	});

	it('solo admite la versión 1 y el modo libre, como el importador', () => {
		expect(node(properties.format_version)).toMatchObject({ const: FORMAT_VERSION });
		expect(node(operationProperties.mode)).toMatchObject({ const: 'libre' });
		expect(node(operationProperties.mode)).not.toHaveProperty('enum');
	});

	it('exige los campos obligatorios de la raíz y de la app', () => {
		expect(schema.required).toEqual(
			expect.arrayContaining(['format_version', 'app', 'sync_schema', 'operations'])
		);
		expect(node(properties.app).required).toEqual(
			expect.arrayContaining(['slug', 'name', 'client_types', 'links'])
		);
	});

	it('no admite claves desconocidas en ningún objeto (IM-FR-06)', () => {
		const objects = objectsOf(schema);
		expect(objects.length).toBeGreaterThan(8);
		for (const object of objects) {
			const strict = object.additionalProperties === false;
			const isRecord = isNode(object.additionalProperties);
			expect(strict || isRecord, JSON.stringify(Object.keys(node(object.properties)))).toBe(true);
		}
	});

	it('los valores por defecto no se exigen en el fichero', () => {
		const required = node(properties.app).required;
		expect(required).not.toContain('description');
		expect(required).not.toContain('allowed_origins');
	});

	it('es estable: coincide con la instantánea revisada (un cambio de formato cambia la instantánea)', async () => {
		const file = 'docs/apps/app-file.schema.snapshot.json';
		const text = await format(JSON.stringify(schema), {
			...(await resolveConfig(file)),
			filepath: file
		});
		await expect(text).toMatchFileSnapshot(
			'../../../../../../../docs/apps/app-file.schema.snapshot.json'
		);
	});
});
