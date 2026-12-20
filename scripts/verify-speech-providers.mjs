// Verificación REAL de los dos proveedores de voz (spec 002, fase 3; ADR 0012). La lanza el propietario con sus claves; el
// código de la aplicación nunca llama a un proveedor real en las pruebas. Usa los mismos adaptadores que el servidor, de modo que
// lo que se comprueba es lo que se despliega: petición, formato de audio y detección de silencio.
//
// Uso (las claves se leen del entorno; con el fichero local: `--env-file=.env`):
//   node --env-file=.env scripts/verify-speech-providers.mjs [--gemini-model <modelo>] [--openai-model <modelo>]
//        [--gemini-voice Kore] [--openai-voice alloy] [--timeout-ms 120000]
//
// Solo se imprime el estado, la duración, los bytes y el veredicto de la comprobación de audio. Nunca la clave, el texto, el audio
// ni el mensaje del proveedor. Cada llamada cuesta unos céntimos de la cuenta del proveedor: un texto de unos 90 caracteres.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

register('./perf-ts-resolver.mjs', pathToFileURL(import.meta.filename));

const args = process.argv.slice(2);
const option = (name, fallback) => {
	const at = args.indexOf(`--${name}`);
	return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback;
};

const { createGeminiTts, GEMINI_ENDPOINT } =
	await import('../src/lib/server/adapters/gemini-tts/synthesizer.ts');
const { createOpenAiTts, OPENAI_ENDPOINT } =
	await import('../src/lib/server/adapters/openai-tts/synthesizer.ts');
const { checkSpeechAudio } = await import('../src/lib/server/features/ai/domain/audio-check.ts');

const TEXT = 'Hola, esto es una prueba breve de síntesis de voz para comprobar el servicio.';
const timeoutMs = Number(option('timeout-ms', '120000'));
let failed = false;

async function verify(name, synthesizer, model, voice) {
	if (synthesizer === null) {
		console.log(`${name}: SIN CLAVE (se omite)`);
		return;
	}
	if (model === undefined) {
		console.log(`${name}: falta --${name.toLowerCase()}-model <modelo> (se omite)`);
		failed = true;
		return;
	}
	const started = performance.now();
	const outcome = await synthesizer.synthesize({
		model,
		language: 'es',
		turns: [{ speaker: 'A', text: TEXT }],
		voices: { A: voice },
		speed: null,
		timeoutMs,
		signal: new AbortController().signal
	});
	const seconds = ((performance.now() - started) / 1000).toFixed(1);
	if (outcome.status !== 'ok') {
		console.log(
			`${name}: ERROR motivo=${outcome.reason} http=${outcome.httpStatus ?? '-'} tiempo=${seconds}s`
		);
		failed = true;
		return;
	}
	const check = checkSpeechAudio({ pcm: outcome.pcm, characters: Array.from(TEXT).length });
	console.log(
		`${name}: OK bytes=${outcome.pcm.length} frecuencia=${outcome.sampleRate} audio=${check.ok ? `${check.durationMs} ms` : `NO PLAUSIBLE (${check.reason})`} tiempo=${seconds}s`
	);
	if (!check.ok || outcome.sampleRate !== 24_000) failed = true;
}

await verify(
	'Gemini',
	process.env.GEMINI_API_KEY
		? createGeminiTts({ baseUrl: GEMINI_ENDPOINT, apiKey: process.env.GEMINI_API_KEY })
		: null,
	option('gemini-model'),
	option('gemini-voice', 'Kore')
);
await verify(
	'OpenAI',
	process.env.OPENAI_API_KEY
		? createOpenAiTts({ baseUrl: OPENAI_ENDPOINT, apiKey: process.env.OPENAI_API_KEY })
		: null,
	option('openai-model'),
	option('openai-voice', 'alloy')
);

process.exit(failed ? 1 : 0);
