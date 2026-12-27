// Reducción en el navegador de las fotos que superan el máximo de píxeles del servidor (spec 011, FP-FR-002): las de 48 o
// 50 Mpx de los móviles se redibujan a un tamaño admitido antes de subirlas. El servidor vuelve a comprobar y regenera la
// imagen igual. Sin JavaScript se envía el original y el servidor avisa.
import { PHOTO_MAX_BYTES, PHOTO_MAX_PIXELS } from '$lib/shared/photo';

/** Lado largo de la copia reducida: el mayor acercamiento (×4) aún deja un recorte de más de 256 px en una foto 4:3. */
const LONG_SIDE = 4096;
const QUALITY = 0.9;

export interface Size {
	readonly width: number;
	readonly height: number;
}

/** Tamaño de la copia, con la misma proporción; `null` si la imagen ya cabe. */
export function reducedSize({ width, height }: Size): Size | null {
	if (width * height <= PHOTO_MAX_PIXELS) return null;
	const scale = LONG_SIDE / Math.max(width, height);
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob | null> =>
	new Promise((resolve) => {
		canvas.toBlob(resolve, type, QUALITY);
	});

/**
 * La copia reducida como fichero, o `null` si el navegador no puede hacerla. Los JPEG siguen en JPEG; PNG y WebP salen en
 * PNG para conservar la transparencia y, si así pasan del máximo de bytes, en JPEG sobre blanco.
 */
export async function reducePhoto(
	source: CanvasImageSource,
	size: Size,
	type: string
): Promise<File | null> {
	const canvas = document.createElement('canvas');
	canvas.width = size.width;
	canvas.height = size.height;
	const context = canvas.getContext('2d');
	if (context === null) return null;
	context.imageSmoothingQuality = 'high';
	context.drawImage(source, 0, 0, size.width, size.height);
	let blob = await toBlob(canvas, type === 'image/jpeg' ? 'image/jpeg' : 'image/png');
	if (blob === null || blob.size > PHOTO_MAX_BYTES) {
		// Debajo de lo ya dibujado: solo se ve donde había transparencia.
		context.globalCompositeOperation = 'destination-over';
		context.fillStyle = 'white';
		context.fillRect(0, 0, size.width, size.height);
		blob = await toBlob(canvas, 'image/jpeg');
	}
	if (blob === null || blob.size > PHOTO_MAX_BYTES) return null;
	const extension = blob.type === 'image/png' ? 'png' : 'jpg';
	return new File([blob], `foto.${extension}`, { type: blob.type });
}
