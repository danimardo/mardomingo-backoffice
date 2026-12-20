// `POST /api/v1/ai/speech` (spec 002, fase 3; LV-FR-14 a LV-FR-18; contracts/api-v1-delta.md §4). JSON con el diálogo de uno o
// dos hablantes y la voz de cada uno; el audio vuelve en base64 (PCM s16le mono a 24 kHz) y no se guarda.
import { apiFallback, apiRoute } from '$lib/server/api/handler';
import { validationErrorResponse } from '$lib/server/api/errors';
import { jsonResponse } from '$lib/server/api/headers';
import { firstIssuePath, jsonBodyOf } from '$lib/server/api/body';
import { requireApp, requireAppSession } from '$lib/server/api/session';
import { getComposition } from '$lib/server/composition.cache';
import { SpeechRequestBody, idempotencyKeyOf, runSpeech } from '$lib/server/features/ai';

export const POST = apiRoute(async (event) => {
	const app = requireApp(event);
	const session = requireAppSession(event);

	const key = idempotencyKeyOf(event.request.headers.get('Idempotency-Key'));
	if (!key.ok) return validationErrorResponse('Idempotency-Key');

	const parsed = SpeechRequestBody.safeParse(await jsonBodyOf(event.request));
	if (!parsed.success) return validationErrorResponse(firstIssuePath(parsed.error.issues));

	const composition = getComposition();
	const result = await runSpeech(
		composition.ai,
		composition.speech,
		{
			userId: session.userId,
			appId: app.id,
			appTitle: app.name,
			sessionId: session.sessionId,
			appVersion: app.version,
			idempotencyKey: key.key,
			signal: event.request.signal
		},
		parsed.data
	);

	if (result === null) return new Response(null, { status: 204 });
	return jsonResponse(result, { status: 200, headers: { 'cache-control': 'no-store' } });
});

export const fallback = apiFallback(['POST']);
