// Marcador de privacidad (BE-FR-38 CA1, principio VII; T177). El contenido de la petición nunca se guarda: tras operaciones
// completadas, fallidas, moderadas y canceladas, el texto del mensaje no aparece en ninguna tabla de SQLite ni en los
// eventos del logger, y los errores del proveedor se registran sin su mensaje.
import { and, eq } from 'drizzle-orm';
import { appOperations } from '$lib/server/features/apps/schema';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runChat } from './service';
import { runSpeech, type SpeechDeps } from './speech';
import { createFakeSynthesizer } from '$lib/server/adapters/speech/fake';
import { addSpeechOperation } from '../../../../../tests/builders/speech';
import { chatBody, chatFixture, type ChatFixture } from '../../../../../tests/builders/chat';
import {
	markerInDatabase,
	markerInLogs,
	privacyMarker
} from '../../../../../tests/fixtures/privacy-marker';

let MARKER = '';

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
	MARKER = privacyMarker();
});

afterEach(() => {
	f.close();
});

describe('marcador de privacidad (BE-FR-38)', () => {
	it('el texto del mensaje no aparece en ninguna tabla ni en los eventos tras los cuatro desenlaces', async () => {
		const body = chatBody({ messages: [{ role: 'user', content: MARKER }] });

		// Completada.
		await runChat(f.deps, f.context(), body);

		// Fallida (todos los intentos).
		f.gateway.answerNext({ status: 'error', reason: 'http', httpStatus: 500 });
		f.gateway.answerNext({ status: 'error', reason: 'http', httpStatus: 500 });
		f.gateway.answerNext({ status: 'error', reason: 'http', httpStatus: 500 });
		await runChat(f.deps, f.context(), body).catch(() => undefined);

		// Moderada.
		f.gateway.answerNext({ status: 'flagged' });
		await runChat(f.deps, f.context(), body).catch(() => undefined);

		// Cancelada antes de la respuesta.
		f.gateway.holdNext();
		const controller = new AbortController();
		const pending = runChat(f.deps, f.context({ signal: controller.signal }), body);
		controller.abort();
		await pending;

		expect(f.gateway.chatCalls.some((call) => JSON.stringify(call.messages).includes(MARKER))).toBe(
			true
		);
		expect(markerInDatabase(f.base.database, MARKER)).toBe(false);
		expect(markerInLogs(f.base.logger, MARKER)).toBe(false);
	});
	it('[LV-FR-02, LV-FR-09] con imagen y con rechazo del contenido, ni el texto ni la imagen se guardan ni se registran', async () => {
		f.base.db
			.update(appOperations)
			.set({ capabilities: { image_input: true, structured_output: false, tools: false } })
			.where(and(eq(appOperations.appId, SEEDED_APP_ID), eq(appOperations.key, 'improve')))
			.run();
		// Carga útil base64 reconocible: si aparece en una tabla o en un evento, la imagen se habría guardado.
		const imagePayload = `${MARKER.replace(/[^A-Za-z0-9]/g, 'A')}QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo`;
		const body = {
			operation: 'improve',
			messages: [
				{
					role: 'user' as const,
					content: [
						{ type: 'text' as const, text: MARKER },
						{
							type: 'image_url' as const,
							image_url: { url: `data:image/jpeg;base64,${imagePayload}` }
						}
					]
				}
			]
		};

		await runChat(f.deps, f.context(), body);
		f.gateway.answerNext({ status: 'flagged' });
		await runChat(f.deps, f.context(), body).catch(() => undefined);

		expect(
			f.gateway.chatCalls.some((call) => JSON.stringify(call.messages).includes(imagePayload))
		).toBe(true);
		for (const secret of [MARKER, imagePayload]) {
			expect(markerInDatabase(f.base.database, secret)).toBe(false);
			expect(markerInLogs(f.base.logger, secret)).toBe(false);
		}
	});

	it('[LV-FR-19] con voz, ni el texto ni el audio se guardan ni se registran, ni al completarse, fallar o ser rechazada', async () => {
		addSpeechOperation(f.base.db, 'speech_privacidad', 'gemini');
		const gemini = createFakeSynthesizer();
		const speech: SpeechDeps = { synthesizers: { gemini, openai: null } };
		const speak = (text: string) =>
			runSpeech(f.deps, speech, f.context(), {
				operation: 'speech_privacidad',
				language: 'es',
				turns: [{ speaker: 'A', text }],
				voices: { A: 'v01' }
			});

		const done = await speak(`${MARKER} y ya está, hola a todos.`);
		await speak(`[[fail:provider]] ${MARKER} hola a todos.`).catch(() => undefined);
		await speak(`[[fail:rejected]] ${MARKER} hola a todos.`).catch(() => undefined);

		expect(gemini.calls.some((call) => JSON.stringify(call.turns).includes(MARKER))).toBe(true);
		const audio = done?.audio ?? '';
		expect(audio.length).toBeGreaterThan(100);
		for (const secret of [MARKER, audio.slice(0, 200)]) {
			expect(markerInDatabase(f.base.database, secret)).toBe(false);
			expect(markerInLogs(f.base.logger, secret)).toBe(false);
		}
	});
});
