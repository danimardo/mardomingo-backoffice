// Encuadre de la foto (spec 011, R6): sin lienzo real en jsdom, se comprueba lo que se envía al mover con el teclado.
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PhotoCropper from './PhotoCropper.svelte';

const drawImage = vi.fn();

beforeEach(() => {
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn().mockResolvedValue({ width: 400, height: 200, close: vi.fn() })
	);
	// jsdom no tiene lienzo: basta con que el componente pueda dibujar.
	Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
		configurable: true,
		value: () => ({ drawImage, clearRect: vi.fn() })
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function valueOf(container: HTMLElement, name: string): string {
	return container.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? '';
}

async function chosen() {
	const view = render(PhotoCropper);
	const input = view.container.querySelector<HTMLInputElement>('input[type="file"]');
	if (input === null) throw new Error('falta el campo');
	Object.defineProperty(input, 'files', { value: [new File(['x'], 'foto.png')] });
	await fireEvent.change(input);
	const frame = await screen.findByRole('button', { name: 'Encuadre' });
	return { ...view, frame };
}

describe('PhotoCropper [BE-FR-130]', () => {
	it('sin fichero no envía ningún recorte', () => {
		const { container } = render(PhotoCropper);

		expect(container.querySelector('input[name="recorteX"]')).toBeNull();
	});

	it('al elegir una imagen parte del cuadrado central', async () => {
		const { container } = await chosen();

		expect(valueOf(container, 'recorteX')).toBe('250000');
		expect(valueOf(container, 'recorteY')).toBe('0');
		expect(valueOf(container, 'recorteLado')).toBe('1000000');
	});

	it('las flechas mueven el encuadre sin salirse de la imagen', async () => {
		const { container, frame } = await chosen();

		await fireEvent.keyDown(frame, { key: 'ArrowRight' });
		expect(valueOf(container, 'recorteX')).toBe('275000');

		for (let step = 0; step < 20; step += 1) await fireEvent.keyDown(frame, { key: 'ArrowLeft' });
		expect(valueOf(container, 'recorteX')).toBe('0');
	});

	it('el deslizador acerca la imagen', async () => {
		const { container } = await chosen();

		await fireEvent.input(screen.getByRole('slider', { name: 'Acercar' }), {
			target: { value: '2' }
		});

		expect(valueOf(container, 'recorteLado')).toBe('500000');
		expect(drawImage).toHaveBeenCalled();
	});
});
