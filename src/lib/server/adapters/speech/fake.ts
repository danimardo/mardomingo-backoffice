// Simulador de síntesis de voz (spec 002; T043, T046). Hace de los dos proveedores en pruebas y en el entorno `APP_ENV=test`:
// devuelve un tono PCM s16le mono 24 kHz de duración plausible (≈ caracteres / 15 s, dentro del rango de la validación) o
// el fallo previsto. Se puede forzar un fallo con un marcador al principio del primer turno (`[[fail:provider]]`,
// `[[fail:timeout]]`, `[[fail:rejected]]`, `[[fail:silent]]`, `[[fail:empty]]`, `[[fail:billing]]`); como solo lo usa el
// entorno de pruebas, un marcador en producción no tiene efecto (allí no se compone este simulador).
import type { SpeechSynthesizer, SynthesizeOutcome, SynthesizeRequest } from './synthesizer';

export interface FakeSynthesizer extends SpeechSynthesizer {
	readonly calls: SynthesizeRequest[];
	/** Resultado de la próxima llamada no retenida. Por defecto, un tono de duración plausible. */
	answerNext(outcome: SynthesizeOutcome): void;
	/** La próxima llamada queda retenida hasta que el test la resuelve o se aborta. */
	holdNext(): void;
	readonly held: {
		readonly request: SynthesizeRequest;
		resolve(outcome: SynthesizeOutcome): void;
	}[];
}

const SAMPLE_RATE = 24_000;
const ABORTED: SynthesizeOutcome = Object.freeze({
	status: 'error',
	reason: 'aborted',
	httpStatus: null
});

/** Tono de `seconds` segundos y amplitud dada (0 = silencio). */
export function tonePcm(seconds: number, amplitude = 8000): Uint8Array {
	const samples = Math.max(1, Math.round(seconds * SAMPLE_RATE));
	const bytes = new Uint8Array(samples * 2);
	const view = new DataView(bytes.buffer);
	for (let i = 0; i < samples; i += 1) {
		view.setInt16(
			i * 2,
			Math.round(Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE) * amplitude),
			true
		);
	}
	return bytes;
}

const FORCED: Readonly<Record<string, SynthesizeOutcome>> = Object.freeze({
	provider: { status: 'error', reason: 'http', httpStatus: 500 },
	timeout: { status: 'error', reason: 'timeout', httpStatus: null },
	rejected: { status: 'error', reason: 'rejected', httpStatus: 400 },
	billing: { status: 'error', reason: 'billing', httpStatus: 429 }
});

function defaultOutcome(request: SynthesizeRequest): SynthesizeOutcome {
	const text = request.turns.map((turn) => turn.text).join(' ');
	const marker = /^\[\[fail:(\w+)\]\]/.exec(request.turns[0]?.text ?? '')?.[1];
	if (marker !== undefined) {
		const forced = FORCED[marker];
		if (forced !== undefined) return forced;
		if (marker === 'empty')
			return { status: 'ok', pcm: new Uint8Array(0), sampleRate: SAMPLE_RATE };
		if (marker === 'silent') {
			return {
				status: 'ok',
				pcm: tonePcm(Math.max(1, text.length / 15), 0),
				sampleRate: SAMPLE_RATE
			};
		}
	}
	const speed = request.speed ?? 1;
	return {
		status: 'ok',
		pcm: tonePcm(Math.max(0.5, text.length / 15 / speed)),
		sampleRate: SAMPLE_RATE
	};
}

export function createFakeSynthesizer(): FakeSynthesizer {
	const queue: SynthesizeOutcome[] = [];
	const calls: SynthesizeRequest[] = [];
	const held: FakeSynthesizer['held'][number][] = [];
	let holdNextCall = false;

	return {
		calls,
		held,
		synthesize(request: SynthesizeRequest): Promise<SynthesizeOutcome> {
			calls.push(request);
			if (request.signal.aborted) return Promise.resolve(ABORTED);
			if (holdNextCall) {
				holdNextCall = false;
				return new Promise((resolve) => {
					held.push({ request, resolve });
					request.signal.addEventListener('abort', () => {
						resolve(ABORTED);
					});
				});
			}
			return Promise.resolve(queue.shift() ?? defaultOutcome(request));
		},
		answerNext(outcome: SynthesizeOutcome): void {
			queue.push(outcome);
		},
		holdNext(): void {
			holdNextCall = true;
		}
	};
}
