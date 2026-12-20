// Alta de operaciones de voz (spec 002, fase 3; T038, T039): `speech_config` es obligatorio y válido en las de voz, y no puede
// existir en las demás. Los fallos son `VALIDATION_ERROR` en `operation` y no dejan nada creado.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import {
	appsTestContext,
	chatOperation,
	type AppsTestContext
} from '../../../../../tests/builders/apps';
import { appOperations } from './schema';
import { createOperation, type NewOperation } from './service';

let f: CreditsFixture;
let ctx: AppsTestContext;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 11, 20, 9, 0, 0));
	ctx = appsTestContext(f.db, 58);
});

afterEach(() => {
	f.close();
});

const SPEECH = {
	provider: 'gemini',
	maxSpeakers: 2,
	maxTurnsPerRequest: 12,
	maxCharsPerRequest: 2_500,
	supportsSpeed: false,
	sampleRate: 24_000,
	languages: ['es', 'en']
};

function create(key: string, overrides: Partial<NewOperation>) {
	return createOperation(ctx.deps, ctx.adminId, SEEDED_APP_ID, {
		...chatOperation(key),
		...overrides
	});
}

function stored(key: string) {
	return f.db.select().from(appOperations).where(eq(appOperations.key, key)).all();
}

describe('alta de operaciones de voz', () => {
	it('una operación de voz con su configuración válida se guarda con ella', () => {
		create('voz_ok', { kind: 'speech', model: 'gemini-tts', speechConfig: SPEECH });

		expect(stored('voz_ok')).toEqual([
			expect.objectContaining({ kind: 'speech', speechConfig: SPEECH })
		]);
	});

	it.each<[string, Partial<NewOperation>]>([
		['sin configuración de voz', { kind: 'speech' }],
		['con la configuración de voz en una de chat', { kind: 'chat', speechConfig: SPEECH }],
		[
			'con un proveedor desconocido',
			{ kind: 'speech', speechConfig: { ...SPEECH, provider: 'otro' } }
		],
		['con tres hablantes', { kind: 'speech', speechConfig: { ...SPEECH, maxSpeakers: 3 } }],
		['con otra frecuencia', { kind: 'speech', speechConfig: { ...SPEECH, sampleRate: 16_000 } }],
		[
			'con idiomas repetidos',
			{ kind: 'speech', speechConfig: { ...SPEECH, languages: ['es', 'es'] } }
		],
		['con un campo desconocido', { kind: 'speech', speechConfig: { ...SPEECH, modelo: 'x' } }]
	])('%s lanza VALIDATION_ERROR y no crea nada', (_label, overrides) => {
		expect(() => create('voz_mal', { model: 'gemini-tts', ...overrides })).toThrow(
			expect.objectContaining({ code: 'VALIDATION_ERROR', details: { field: 'operation' } })
		);
		expect(stored('voz_mal')).toHaveLength(0);
	});
});
