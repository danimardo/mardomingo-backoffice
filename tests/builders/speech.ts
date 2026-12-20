// Operación de voz de prueba sobre la app sembrada (spec 002, fase 3; T044, T050): sin pasar por el panel, con el simulador de
// síntesis. Los límites son pequeños para poder superarlos en una prueba.
import type { Db } from '$lib/server/db/client';
import { appOperations } from '$lib/server/features/apps/schema';
import { toMicro } from '$lib/shared/money';
import { SEEDED_APP_ID } from '../setup/integration.global-setup';

export function addSpeechOperation(
	db: Db,
	key: string,
	provider: 'gemini' | 'openai',
	overrides: { maxSpeakers?: 1 | 2; timeoutMs?: number; maxChars?: number } = {}
): void {
	db.insert(appOperations)
		.values({
			id: `aop_${key}`,
			appId: SEEDED_APP_ID,
			key,
			name: key,
			kind: 'speech',
			mode: 'libre',
			model: `${provider}-tts-test`,
			maxCostMicro: toMicro(500_000_000),
			timeoutMs: overrides.timeoutMs ?? 5_000,
			capabilities: { image_input: false, structured_output: false, tools: false },
			speechConfig: {
				provider,
				maxSpeakers: overrides.maxSpeakers ?? 2,
				maxTurnsPerRequest: 6,
				maxCharsPerRequest: overrides.maxChars ?? 400,
				supportsSpeed: provider === 'openai',
				sampleRate: 24_000,
				languages: ['es', 'en']
			},
			active: true
		})
		.run();
}
