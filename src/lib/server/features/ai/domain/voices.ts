// Catálogo de voces de `/ai/speech` (spec 002, ADR 0012 decisión 3; T041). Puro: sin I/O. Cada voz tiene un identificador
// PROPIO y estable (`v01`…) que es el que ve el cliente y se guarda en sus proyectos; el nombre del proveedor
// (`providerVoice`) nunca sale del servidor. Una voz retirada se marca `retired`: deja de publicarse y la petición que la
// pida recibe `VOICE_UNAVAILABLE`. Un identificador, una vez publicado, no se reutiliza ni cambia de significado.
//
// Lista inicial: las voces prediseñadas de Gemini TTS (30, `v01`–`v30`) y las de OpenAI TTS (9, `v31`–`v39`), que son las
// que LexVox lleva hoy. PENDIENTE DE CONFIRMAR con LexVox (la fuente de requisitos solo da los totales) y de verificar con
// cada proveedor, porque ambos cambian su catálogo.

export type SpeechProviderName = 'gemini' | 'openai';

export interface VoiceEntry {
	/** Identificador propio y estable, el que ve el cliente. */
	readonly id: string;
	readonly name: string;
	/** Rasgo de la voz, en español, para elegirla. */
	readonly description: string;
	readonly provider: SpeechProviderName;
	/** Identificador del proveedor. NUNCA se serializa en una respuesta. */
	readonly providerVoice: string;
	readonly retired: boolean;
}

const gemini = (
	[
		['Zephyr', 'luminosa'],
		['Puck', 'alegre'],
		['Charon', 'informativa'],
		['Kore', 'firme'],
		['Fenrir', 'entusiasta'],
		['Leda', 'juvenil'],
		['Orus', 'firme'],
		['Aoede', 'desenfadada'],
		['Callirrhoe', 'tranquila'],
		['Autonoe', 'luminosa'],
		['Enceladus', 'suave y aireada'],
		['Iapetus', 'clara'],
		['Umbriel', 'tranquila'],
		['Algieba', 'fluida'],
		['Despina', 'fluida'],
		['Erinome', 'clara'],
		['Algenib', 'grave y áspera'],
		['Rasalgethi', 'informativa'],
		['Laomedeia', 'alegre'],
		['Achernar', 'suave'],
		['Alnilam', 'firme'],
		['Schedar', 'uniforme'],
		['Gacrux', 'madura'],
		['Pulcherrima', 'directa'],
		['Achird', 'cercana'],
		['Zubenelgenubi', 'informal'],
		['Vindemiatrix', 'amable'],
		['Sadachbia', 'viva'],
		['Sadaltager', 'experta'],
		['Sulafat', 'cálida']
	] as const
).map(([providerVoice, description], index): VoiceEntry => ({
	id: `v${String(index + 1).padStart(2, '0')}`,
	name: providerVoice,
	description,
	provider: 'gemini',
	providerVoice,
	retired: false
}));

const openai = (
	[
		['alloy', 'Alloy', 'neutra'],
		['ash', 'Ash', 'serena'],
		['coral', 'Coral', 'cálida'],
		['echo', 'Echo', 'serena y grave'],
		['fable', 'Fable', 'expresiva'],
		['nova', 'Nova', 'enérgica'],
		['onyx', 'Onyx', 'profunda'],
		['sage', 'Sage', 'reposada'],
		['shimmer', 'Shimmer', 'suave']
	] as const
).map(([providerVoice, name, description], index): VoiceEntry => ({
	id: `v${String(index + 31)}`,
	name,
	description,
	provider: 'openai',
	providerVoice,
	retired: false
}));

export const VOICE_CATALOG: readonly VoiceEntry[] = Object.freeze([...gemini, ...openai]);

export interface PublicVoice {
	readonly id: string;
	readonly name: string;
	readonly description: string;
}

/** Voces que se publican para un proveedor: las no retiradas, sin el identificador del proveedor. */
export function publicVoicesOf(
	provider: SpeechProviderName,
	catalog: readonly VoiceEntry[] = VOICE_CATALOG
): readonly PublicVoice[] {
	return catalog
		.filter((voice) => voice.provider === provider && !voice.retired)
		.map(({ id, name, description }) => ({ id, name, description }));
}

export type VoiceResolution =
	{ readonly ok: true; readonly providerVoice: string } | { readonly ok: false };

/** Identificador del proveedor para una voz propia; falla si no existe, está retirada o es de otro proveedor. */
export function resolveVoice(
	provider: SpeechProviderName,
	id: string,
	catalog: readonly VoiceEntry[] = VOICE_CATALOG
): VoiceResolution {
	const voice = catalog.find((entry) => entry.id === id);
	if (voice === undefined || voice.retired || voice.provider !== provider) return { ok: false };
	return { ok: true, providerVoice: voice.providerVoice };
}
