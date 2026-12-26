// Saneado real con `sharp` (spec 011, research R5): entradas hostiles, orientación y ausencia de metadatos.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { RegionOf } from './image-processor';
import { AVATAR_MAX_BYTES, createSharpImageProcessor } from './sharp';

const processor = createSharpImageProcessor();
const whole: RegionOf = (width, height) => ({ left: 0, top: 0, size: Math.min(width, height) });
const flat = (width: number, height: number, color = { r: 200, g: 30, b: 30 }) =>
	sharp({ create: { width, height, channels: 3, background: color } });

async function avatarOf(input: Buffer, regionOf: RegionOf = whole): Promise<Buffer> {
	const result = await processor.toAvatar(input, regionOf);
	if (!result.ok) throw new Error(`rechazada: ${result.reason}`);
	return result.image;
}

async function reasonOf(input: Buffer, regionOf: RegionOf = whole): Promise<string> {
	const result = await processor.toAvatar(input, regionOf);
	return result.ok ? 'aceptada' : result.reason;
}

const firstPixel = async (image: Buffer) => [
	...(await sharp(image).raw().toBuffer()).subarray(0, 3)
];

describe('saneado de la foto [BE-FR-130]', () => {
	it.each(['jpeg', 'png', 'webp'] as const)('%s → WebP de 256 px', async (format) => {
		const image = await avatarOf(await flat(300, 200).toFormat(format).toBuffer());

		const meta = await sharp(image).metadata();
		expect([meta.format, meta.width, meta.height]).toEqual(['webp', 256, 256]);
	});

	it('quita EXIF (ubicación, cámara) y endereza según la orientación', async () => {
		// Mitad izquierda roja y derecha azul, marcada como girada 90°: enderezada, la roja queda arriba.
		const blue = await flat(100, 100, { r: 0, g: 0, b: 255 }).png().toBuffer();
		const painted = await flat(200, 100)
			.composite([{ input: blue, left: 100, top: 0 }])
			.png()
			.toBuffer();
		const input = await sharp(painted)
			.jpeg()
			.withExif({
				IFD0: { Model: 'camara-secreta' },
				IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 25/1 0/1' }
			})
			.withMetadata({ orientation: 6 })
			.toBuffer();
		expect((await sharp(input).metadata()).orientation).toBe(6);

		const image = await avatarOf(input, () => ({ left: 0, top: 0, size: 100 }));
		const meta = await sharp(image).metadata();

		expect([meta.exif, meta.icc, meta.xmp, meta.iptc, meta.orientation]).toEqual([
			undefined,
			undefined,
			undefined,
			undefined,
			undefined
		]);
		expect(image.includes('camara-secreta')).toBe(false);
		const [red, , bluish] = await firstPixel(image);
		expect(red).toBeGreaterThan(150);
		expect(bluish).toBeLessThan(100);
	});

	it('entrega al recorte las dimensiones ya orientadas', async () => {
		const input = await flat(200, 100).jpeg().withMetadata({ orientation: 6 }).toBuffer();
		const seen: number[] = [];

		await avatarOf(input, (width, height) => {
			seen.push(width, height);
			return { left: 0, top: 0, size: 100 };
		});

		expect(seen).toEqual([100, 200]);
	});

	it.each([
		['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>')],
		['GIF', Buffer.from('GIF89a................')],
		['texto', Buffer.from('no soy una imagen')],
		['vacío', Buffer.alloc(0)],
		['RIFF que no es WebP', Buffer.from('RIFF0000WAVEfmt ')]
	])('%s se rechaza por su firma', async (_name, input) => {
		expect(await reasonOf(input)).toBe('type');
	});

	it('truncada o con la firma y basura: dañada', async () => {
		const jpeg = await flat(300, 300).jpeg().toBuffer();

		expect(await reasonOf(jpeg.subarray(0, Math.floor(jpeg.length / 2)))).toBe('damaged');
		expect(await reasonOf(Buffer.concat([jpeg.subarray(0, 3), Buffer.alloc(200, 7)]))).toBe(
			'damaged'
		);
	});

	it('menos de 64 px de lado o más de 24 Mpx se rechazan', async () => {
		expect(await reasonOf(await flat(63, 500).png().toBuffer())).toBe('dimensions');
		expect(await reasonOf(await flat(6001, 4000).png().toBuffer())).toBe('dimensions');
	});

	it('24 Mpx justos se admiten', async () => {
		expect((await avatarOf(await flat(6000, 4000).png().toBuffer())).length).toBeGreaterThan(0);
	});

	it('un recorte que no cabe se rechaza', async () => {
		expect(await reasonOf(await flat(100, 100).png().toBuffer(), () => null)).toBe('region');
	});

	it('de una imagen animada solo queda el primer fotograma', async () => {
		const frames = Buffer.concat([
			await flat(100, 100).raw().toBuffer(),
			await flat(100, 100, { r: 0, g: 0, b: 255 }).raw().toBuffer()
		]);
		const animated = await sharp(frames, {
			raw: { width: 100, height: 200, channels: 3, pageHeight: 100 }
		})
			.webp({ loop: 0 })
			.toBuffer();
		expect((await sharp(animated).metadata()).pages).toBe(2);

		const image = await avatarOf(animated);

		expect((await sharp(image).metadata()).pages).toBeUndefined();
		const [red] = await firstPixel(image);
		expect(red).toBeGreaterThan(150);
	});

	it('una imagen de puro ruido con transparencia cabe en el tope de la tabla', async () => {
		const side = 512;
		const noise = Buffer.alloc(side * side * 4);
		let state = 12_345;
		for (let index = 0; index < noise.length; index += 1) {
			state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
			noise[index] = (state >>> 16) & 0xff;
		}
		const input = await sharp(noise, { raw: { width: side, height: side, channels: 4 } })
			.png()
			.toBuffer();

		expect((await avatarOf(input)).length).toBeLessThanOrEqual(AVATAR_MAX_BYTES);
	});
});
