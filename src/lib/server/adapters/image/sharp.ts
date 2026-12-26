// Saneado con `sharp` (research R5): firma de bytes antes de decodificar, tope de píxeles, `failOn: 'warning'`, orientación
// EXIF, recorte, 256 × 256 WebP. `sharp` no copia metadatos a la salida salvo que se le pida, y solo lee el primer fotograma.
import sharp from 'sharp';
import { PHOTO_MAX_PIXELS } from '$lib/shared/photo';
import type { ImageProcessor, ProcessedImage, RegionOf } from './image-processor';

export const AVATAR_SIZE = 256;
export const AVATAR_MAX_BYTES = 204_800;
const MIN_SIDE = 64;

// Sin caché de operaciones: cada foto es distinta y la memoria importa más que repetir un cálculo.
sharp.cache(false);

const startsWith = (input: Buffer, bytes: readonly number[], at = 0): boolean =>
	bytes.every((byte, index) => input[at + index] === byte);

/** JPEG, PNG o WebP según sus primeros bytes. Nunca SVG ni GIF, se declare lo que se declare. */
function hasAllowedSignature(input: Buffer): boolean {
	return (
		startsWith(input, [0xff, 0xd8, 0xff]) ||
		startsWith(input, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ||
		(startsWith(input, [0x52, 0x49, 0x46, 0x46]) && startsWith(input, [0x57, 0x45, 0x42, 0x50], 8))
	);
}

async function toAvatar(input: Buffer, regionOf: RegionOf): Promise<ProcessedImage> {
	if (!hasAllowedSignature(input)) return { ok: false, reason: 'type' };
	try {
		// La cabecera se lee sin tope para poder decir «dimensiones» en lugar de «dañada»; no decodifica píxeles.
		const header = await sharp(input, { limitInputPixels: false }).metadata();
		const { width, height } = header.autoOrient;
		if (width * height > PHOTO_MAX_PIXELS || Math.min(width, height) < MIN_SIDE) {
			return { ok: false, reason: 'dimensions' };
		}
		const region = regionOf(width, height);
		if (region === null) return { ok: false, reason: 'region' };
		const options = {
			limitInputPixels: PHOTO_MAX_PIXELS,
			failOn: 'warning',
			autoOrient: true
		} as const;
		const encode = (quality: number): Promise<Buffer> =>
			sharp(input, options)
				.extract({ left: region.left, top: region.top, width: region.size, height: region.size })
				.resize(AVATAR_SIZE, AVATAR_SIZE)
				.webp({ quality, alphaQuality: quality })
				.toBuffer();
		let image = await encode(80);
		// Una imagen de puro ruido puede pasarse del tope de la tabla: se comprime más.
		if (image.length > AVATAR_MAX_BYTES) image = await encode(40);
		return { ok: true, image };
	} catch {
		// Cualquier fallo del decodificador con una firma válida es un fichero dañado. No se registra su contenido.
		return { ok: false, reason: 'damaged' };
	}
}

export function createSharpImageProcessor(): ImageProcessor {
	return { toAvatar };
}
