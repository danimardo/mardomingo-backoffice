// Subida de la foto de perfil (spec 011, contracts/primeros-pasos-y-foto.md): el fichero y, opcionales, los tres enteros del
// recorte elegido en el navegador (partes por millón). O los tres o ninguno. El contenido del fichero se valida aparte.
import * as z from 'zod';
import { PHOTO_MAX_BYTES } from '$lib/shared/photo';

const ppm = z.preprocess(
	(value) => (value === '' || value === null ? undefined : value),
	z.coerce.number().int().min(0).max(1_000_000).optional()
);

export const PhotoUploadSchema = z
	.object({
		foto: z.file().min(1).max(PHOTO_MAX_BYTES),
		recorteX: ppm,
		recorteY: ppm,
		recorteLado: ppm
	})
	.refine(
		(value) => {
			const given = [value.recorteX, value.recorteY, value.recorteLado].filter(
				(part) => part !== undefined
			).length;
			return given === 0 || given === 3;
		},
		{ path: ['recorteLado'] }
	);
