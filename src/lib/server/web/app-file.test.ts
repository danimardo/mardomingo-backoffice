// Ayuda de las rutas de importación de apps (spec 005): lectura del fichero, decisiones del formulario y límites.
import { describe, expect, it } from 'vitest';
import { AppFile } from '$lib/server/features/apps';
import { decisionsOf, readUploadedText } from './app-file';

function fileOf(keys: string[]): AppFile {
	return AppFile.parse({
		format_version: 1,
		app: {
			slug: 'mi-app',
			name: 'Mi app',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } }
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations: keys.map((key) => ({
			key,
			name: key,
			kind: 'chat',
			max_output_tokens: 10,
			timeout_ms: 1000,
			capabilities: { image_input: false, structured_output: false, tools: false }
		}))
	});
}

function formOf(fields: Record<string, string>): FormData {
	const form = new FormData();
	for (const [key, value] of Object.entries(fields)) form.set(key, value);
	return form;
}

describe('readUploadedText', () => {
	it('lee el texto pegado', async () => {
		const result = await readUploadedText(formOf({ texto: '{"a":1}' }), 10);
		expect(result).toEqual({ ok: true, text: '{"a":1}' });
	});

	it('lee el fichero subido', async () => {
		const form = new FormData();
		form.set('fichero', new File(['{"b":2}'], 'app.json', { type: 'application/json' }));
		expect(await readUploadedText(form, 10)).toEqual({ ok: true, text: '{"b":2}' });
	});

	it('prefiere el fichero al texto si vienen los dos', async () => {
		const form = new FormData();
		form.set('texto', 'pegado');
		form.set('fichero', new File(['subido'], 'app.json'));
		expect(await readUploadedText(form, 10)).toEqual({ ok: true, text: 'subido' });
	});

	it('rechaza el fichero por tamaño sin leerlo', async () => {
		const form = new FormData();
		form.set('fichero', new File(['x'.repeat(2049)], 'grande.json'));
		expect(await readUploadedText(form, 2)).toEqual({ ok: false, reason: 'too_large' });
	});

	it('rechaza el texto pegado por tamaño en bytes (no en caracteres)', async () => {
		const result = await readUploadedText(formOf({ texto: 'ñ'.repeat(1100) }), 2);
		expect(result).toEqual({ ok: false, reason: 'too_large' });
	});

	it('sin fichero ni texto, o con ambos vacíos, avisa de que falta', async () => {
		expect(await readUploadedText(formOf({}), 10)).toEqual({ ok: false, reason: 'empty' });
		const form = new FormData();
		form.set('texto', '   ');
		form.set('fichero', new File([], 'vacio.json'));
		expect(await readUploadedText(form, 10)).toEqual({ ok: false, reason: 'empty' });
	});
});

describe('decisionsOf', () => {
	it('lee activa, modelo, respaldos, tope y margen de cada operación', () => {
		const form = formOf({
			'op.a.activa': 'true',
			'op.a.modelo': ' modelo/uno ',
			'op.a.respaldos': 'modelo/dos\nmodelo/tres, modelo/cuatro',
			'op.a.tope': '900000',
			'op.a.margen': '3000000',
			'op.a.estimado': '123',
			'op.b.modelo': ''
		});
		const decisions = decisionsOf(form, fileOf(['a', 'b']));
		expect(decisions.a).toEqual({
			active: true,
			model: 'modelo/uno',
			fallbackModels: ['modelo/dos', 'modelo/tres', 'modelo/cuatro'],
			maxCostMicro: 900_000,
			marginPpm: 3_000_000,
			estimatedMaxCostMicroUsd: 123,
			primaryModel: null,
			backupModel: null
		});
		expect(decisions.b).toEqual({
			active: false,
			model: null,
			fallbackModels: [],
			maxCostMicro: null,
			marginPpm: null,
			estimatedMaxCostMicroUsd: null,
			primaryModel: null,
			backupModel: null
		});
	});

	it('un importe que no es un entero se convierte en NaN para que el plan lo rechace', () => {
		const form = formOf({ 'op.a.tope': '1,5', 'op.a.margen': 'abc', 'op.a.estimado': '-3' });
		const decision = decisionsOf(form, fileOf(['a'])).a;
		expect(Number.isNaN(decision?.maxCostMicro)).toBe(true);
		expect(Number.isNaN(decision?.marginPpm)).toBe(true);
		expect(Number.isNaN(decision?.estimatedMaxCostMicroUsd)).toBe(true);
	});

	it('lee los modelos de transcripción editados', () => {
		const form = formOf({ 'op.a.principal': 'voz/dos', 'op.a.respaldo': ' voz/tres ' });
		const decision = decisionsOf(form, fileOf(['a'])).a;
		expect(decision).toMatchObject({ primaryModel: 'voz/dos', backupModel: 'voz/tres' });
	});

	it('solo la cadena exacta `true` marca la operación como activa', () => {
		const form = formOf({ 'op.a.activa': 'on', 'op.b.activa': 'true' });
		const decisions = decisionsOf(form, fileOf(['a', 'b']));
		expect(decisions.a?.active).toBe(false);
		expect(decisions.b?.active).toBe(true);
	});
});
