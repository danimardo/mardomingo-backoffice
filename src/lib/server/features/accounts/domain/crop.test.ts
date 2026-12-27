import { describe, expect, it } from 'vitest';
import { squareOf } from './crop';

describe('recorte de la foto [BE-FR-130]', () => {
	it('sin recorte toma el cuadrado central', () => {
		expect(squareOf(400, 200, null)).toEqual({ left: 100, top: 0, size: 200 });
		expect(squareOf(200, 401, null)).toEqual({ left: 0, top: 100, size: 200 });
	});

	it('pasa las partes por millón a píxeles', () => {
		expect(squareOf(400, 200, { x: 250_000, y: 500_000, side: 500_000 })).toEqual({
			left: 100,
			top: 100,
			size: 100
		});
	});

	it('ajusta el píxel que sobra por el redondeo', () => {
		expect(squareOf(101, 101, { x: 500_000, y: 500_000, side: 500_000 })).toEqual({
			left: 50,
			top: 50,
			size: 51
		});
	});

	it.each([
		{ x: 900_000, y: 0, side: 500_000 },
		{ x: 0, y: 900_000, side: 500_000 },
		{ x: 0, y: 0, side: 0 },
		{ x: 0, y: 0, side: 1_100_000 },
		{ x: -100_000, y: 0, side: 500_000 },
		{ x: 0, y: -100_000, side: 500_000 }
	])('rechaza un recorte que no cabe: %o', (crop) => {
		expect(squareOf(400, 400, crop)).toBeNull();
	});
});
