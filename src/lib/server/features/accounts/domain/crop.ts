// Recorte cuadrado de la foto de perfil (spec 011, R6): el navegador envía tres enteros en partes por millón y el servidor
// calcula los píxeles sobre la imagen ya orientada.

export const CROP_SCALE = 1_000_000;

/** `x` sobre el ancho, `y` sobre el alto y `side` sobre el lado corto. */
export interface CropPpm {
	readonly x: number;
	readonly y: number;
	readonly side: number;
}

export interface Square {
	readonly left: number;
	readonly top: number;
	readonly size: number;
}

/**
 * Cuadrado en píxeles. Sin recorte, el central. `null` si el pedido no cabe en la imagen; el píxel de más que puede dejar el
 * redondeo se ajusta.
 */
export function squareOf(width: number, height: number, crop: CropPpm | null): Square | null {
	const short = Math.min(width, height);
	if (crop === null) {
		return {
			left: Math.floor((width - short) / 2),
			top: Math.floor((height - short) / 2),
			size: short
		};
	}
	const size = Math.round((crop.side / CROP_SCALE) * short);
	const left = Math.round((crop.x / CROP_SCALE) * width);
	const top = Math.round((crop.y / CROP_SCALE) * height);
	if (size < 1 || size > short || left < 0 || top < 0) return null;
	if (left + size > width + 1 || top + size > height + 1) return null;
	return { left: Math.min(left, width - size), top: Math.min(top, height - size), size };
}
