// Tamaño de la copia reducida de la foto (spec 011, FP-FR-002).
import { describe, expect, it } from 'vitest';
import { PHOTO_MAX_PIXELS } from '$lib/shared/photo';
import { reducedSize } from './reduce-photo';

describe('reducedSize [BE-FR-130]', () => {
	it('una imagen de 24 Mpx justos no se toca', () => {
		expect(reducedSize({ width: 6000, height: 4000 })).toBeNull();
	});

	it.each([
		[8000, 6000, 4096, 3072],
		[6000, 8000, 3072, 4096],
		[8192, 6144, 4096, 3072]
	])('%i × %i baja a %i × %i, con la misma proporción', (width, height, toWidth, toHeight) => {
		const size = reducedSize({ width, height });

		expect(size).toEqual({ width: toWidth, height: toHeight });
		expect(toWidth * toHeight).toBeLessThanOrEqual(PHOTO_MAX_PIXELS);
	});
});
