// Lector mínimo de WAV (spec 002; T043). Gemini puede devolver el audio como WAV con cabecera RIFF o como PCM crudo; la
// salida del servicio es siempre PCM sin cabecera. Solo acepta 16 bits, mono y 24 kHz: cualquier otra cosa es `null`, y el
// adaptador la trata como respuesta inválida del proveedor (no se convierte: ambos proveedores documentan 24 kHz mono).

export interface PcmAudio {
	readonly pcm: Uint8Array;
	readonly sampleRate: number;
}

/** PCM sin cabecera de un WAV s16le mono 24 kHz, o `null` si no lo es. */
export function pcmOfWav(bytes: Uint8Array): PcmAudio | null {
	if (bytes.length < 12) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const tag = (offset: number): string =>
		String.fromCharCode(
			view.getUint8(offset),
			view.getUint8(offset + 1),
			view.getUint8(offset + 2),
			view.getUint8(offset + 3)
		);
	if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;

	let format: { channels: number; sampleRate: number; bits: number; code: number } | null = null;
	let offset = 12;
	while (offset + 8 <= bytes.length) {
		const id = tag(offset);
		const size = view.getUint32(offset + 4, true);
		const start = offset + 8;
		if (id === 'fmt ' && start + 16 <= bytes.length) {
			format = {
				code: view.getUint16(start, true),
				channels: view.getUint16(start + 2, true),
				sampleRate: view.getUint32(start + 4, true),
				bits: view.getUint16(start + 14, true)
			};
		} else if (id === 'data') {
			if (format === null) return null;
			if (format.code !== 1 || format.channels !== 1 || format.bits !== 16) return null;
			// El tamaño declarado puede exceder el real en una respuesta cortada: se acota a lo recibido.
			const end = Math.min(start + size, bytes.length);
			return { pcm: bytes.subarray(start, end), sampleRate: format.sampleRate };
		}
		offset = start + size + (size % 2);
	}
	return null;
}

/** Cabecera RIFF de 44 bytes para PCM s16le mono (solo para pruebas y simuladores). */
export function wavOfPcm(pcm: Uint8Array, sampleRate: number): Uint8Array {
	const out = new Uint8Array(44 + pcm.length);
	const view = new DataView(out.buffer);
	const write = (offset: number, text: string): void => {
		for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
	};
	write(0, 'RIFF');
	view.setUint32(4, 36 + pcm.length, true);
	write(8, 'WAVE');
	write(12, 'fmt ');
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	write(36, 'data');
	view.setUint32(40, pcm.length, true);
	out.set(pcm, 44);
	return out;
}
