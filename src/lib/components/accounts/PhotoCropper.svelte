<script lang="ts">
	// Fichero de la foto con encuadre circular (spec 011, research R6). Sin JavaScript queda el campo de fichero nativo y el
	// servidor recorta el centro. Con JavaScript, la imagen elegida se dibuja en un lienzo (sin direcciones `blob:`), se mueve
	// arrastrando o con las flechas y se acerca con el deslizador; se envía el fichero y tres enteros del encuadre. Una imagen
	// que pasa del máximo de píxeles se sustituye en el campo por una copia reducida (`reduce-photo.ts`).
	import FieldHelp from '$lib/components/ui/FieldHelp.svelte';
	import FileField from '$lib/components/ui/FileField.svelte';
	import { photoFileHelp, photoZoomHelp } from '$lib/help/photo';
	import * as m from '$lib/paraglide/messages.js';
	import { reducedSize, reducePhoto } from './reduce-photo';

	interface Props {
		error?: string;
	}

	let { error = '' }: Props = $props();

	const PPM = 1_000_000;
	const CANVAS = 512;
	const MAX_ZOOM = 4;
	/** Cuánto mueve una flecha, como fracción del lado encuadrado. */
	const STEP = 0.05;

	let bitmap = $state.raw<ImageBitmap | null>(null);
	let zoom = $state(1);
	let centre = $state({ x: 0, y: 0 });
	let canvas = $state<HTMLCanvasElement>();
	let drag: { x: number; y: number } | null = null;
	let reduced = $state(false);
	/** Preparación en curso de la imagen elegida: el formulario no se envía hasta que acaba. */
	let preparing: Promise<void> | null = null;
	let chosen = 0;

	const short = $derived(bitmap === null ? 0 : Math.min(bitmap.width, bitmap.height));
	const side = $derived(short / zoom);

	const clamp = (value: number, length: number, size: number): number =>
		Math.min(Math.max(value, size / 2), length - size / 2);

	const left = $derived(bitmap === null ? 0 : clamp(centre.x, bitmap.width, side) - side / 2);
	const top = $derived(bitmap === null ? 0 : clamp(centre.y, bitmap.height, side) - side / 2);

	function move(dx: number, dy: number): void {
		if (bitmap === null) return;
		centre = {
			x: clamp(centre.x + dx, bitmap.width, side),
			y: clamp(centre.y + dy, bitmap.height, side)
		};
	}

	/** Deja en el campo la copia reducida y la devuelve ya decodificada; si el navegador no puede, se envía el original. */
	async function shrink(input: HTMLInputElement, original: ImageBitmap): Promise<ImageBitmap> {
		const size = reducedSize(original);
		if (size === null) return original;
		try {
			const file = await reducePhoto(original, size, input.files?.[0]?.type ?? '');
			if (file === null) return original;
			const copy = await createImageBitmap(file);
			const data = new DataTransfer();
			data.items.add(file);
			input.files = data.files;
			original.close();
			reduced = true;
			return copy;
		} catch {
			return original;
		}
	}

	async function choose(input: HTMLInputElement): Promise<void> {
		const turn = (chosen += 1);
		const file = input.files?.[0];
		bitmap?.close();
		bitmap = null;
		reduced = false;
		if (file === undefined || typeof createImageBitmap !== 'function') return;
		let loaded: ImageBitmap;
		try {
			// La orientación EXIF se aplica aquí: la copia reducida ya sale derecha.
			loaded = await createImageBitmap(file, { imageOrientation: 'from-image' });
		} catch {
			// No es una imagen que el navegador lea: sin encuadre; el servidor dirá por qué no vale.
			return;
		}
		// Si mientras tanto se ha elegido otra, esta se descarta sin tocar el campo.
		if (turn === chosen) loaded = await shrink(input, loaded);
		if (turn !== chosen) {
			loaded.close();
			return;
		}
		zoom = 1;
		centre = { x: loaded.width / 2, y: loaded.height / 2 };
		bitmap = loaded;
	}

	function watchFile(node: HTMLElement) {
		const form = node.closest('form');
		const onChange = (event: Event): void => {
			const input = event.target;
			if (input instanceof HTMLInputElement && input.type === 'file') {
				const task = choose(input).finally(() => {
					if (preparing === task) preparing = null;
				});
				preparing = task;
			}
		};
		// Enviar antes de tener la copia mandaría el original: se espera y se envía después.
		const onSubmit = (event: SubmitEvent): void => {
			if (preparing === null) return;
			event.preventDefault();
			void preparing.then(() => {
				form?.requestSubmit(event.submitter);
			});
		};
		node.addEventListener('change', onChange);
		form?.addEventListener('submit', onSubmit);
		return () => {
			node.removeEventListener('change', onChange);
			form?.removeEventListener('submit', onSubmit);
		};
	}

	$effect(() => {
		if (bitmap === null || canvas === undefined) return;
		const context = canvas.getContext('2d');
		context?.clearRect(0, 0, CANVAS, CANVAS);
		context?.drawImage(bitmap, left, top, side, side, 0, 0, CANVAS, CANVAS);
	});

	const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
		ArrowLeft: [-1, 0],
		ArrowRight: [1, 0],
		ArrowUp: [0, -1],
		ArrowDown: [0, 1]
	};

	function onKeydown(event: KeyboardEvent): void {
		const arrow = ARROWS[event.key];
		if (arrow === undefined) return;
		event.preventDefault();
		move(arrow[0] * side * STEP, arrow[1] * side * STEP);
	}

	function onPointerDown(event: PointerEvent & { currentTarget: HTMLButtonElement }): void {
		event.currentTarget.setPointerCapture(event.pointerId);
		drag = { x: event.clientX, y: event.clientY };
	}

	function onPointerMove(event: PointerEvent & { currentTarget: HTMLButtonElement }): void {
		if (drag === null) return;
		// Arrastrar la imagen a la derecha mueve el encuadre a la izquierda.
		const scale = side / (event.currentTarget.clientWidth || 1);
		move((drag.x - event.clientX) * scale, (drag.y - event.clientY) * scale);
		drag = { x: event.clientX, y: event.clientY };
	}
</script>

<div class="cropper" {@attach watchFile}>
	<FileField
		id="perfil-foto-fichero"
		name="foto"
		label={m.profile_photo_label()}
		accept="image/jpeg,image/png,image/webp"
		hint={m.profile_photo_hint()}
		help={photoFileHelp()}
		{error}
	/>
	<p class="reduced" role="status">{reduced ? m.profile_photo_reduced() : ''}</p>
	{#if bitmap !== null}
		<p id="perfil-encuadre-instrucciones">{m.profile_photo_crop_instructions()}</p>
		<button
			type="button"
			class="frame"
			aria-label={m.profile_photo_crop_label()}
			aria-describedby="perfil-encuadre-instrucciones"
			onkeydown={onKeydown}
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={() => (drag = null)}
			onpointercancel={() => (drag = null)}
		>
			<canvas bind:this={canvas} width={CANVAS} height={CANVAS}></canvas>
		</button>
		<div class="zoom">
			<div class="zoom-label">
				<label for="perfil-encuadre-zoom">{m.profile_photo_zoom()}</label>
				<FieldHelp
					id="perfil-encuadre-zoom"
					subject={m.profile_photo_zoom()}
					help={photoZoomHelp()}
				/>
			</div>
			<input
				id="perfil-encuadre-zoom"
				type="range"
				min="1"
				max={MAX_ZOOM}
				step="0.05"
				bind:value={zoom}
			/>
		</div>
		<input type="hidden" name="recorteX" value={Math.round((left / bitmap.width) * PPM)} />
		<input type="hidden" name="recorteY" value={Math.round((top / bitmap.height) * PPM)} />
		<input type="hidden" name="recorteLado" value={Math.round((side / short) * PPM)} />
	{/if}
</div>

<style>
	.cropper {
		display: grid;
		gap: var(--space-3);
		min-width: 0;
	}

	/* Vacío no ocupa hueco en la rejilla, pero sigue anunciando lo que se escriba. */
	.reduced:empty {
		position: absolute;
	}

	p {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}

	.frame {
		justify-self: center;
		inline-size: min(16rem, 100%);
		aspect-ratio: 1;
		padding: 0;
		overflow: hidden;
		border: 2px solid var(--border-strong);
		border-radius: 50%;
		background: var(--surface-secondary);
		cursor: grab;
		touch-action: none;
	}

	.frame:active {
		cursor: grabbing;
	}

	.frame:focus-visible {
		outline: 3px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	canvas {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}

	.zoom {
		display: grid;
		gap: var(--space-1);
		min-width: 0;
	}

	.zoom-label {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
	}

	input[type='range'] {
		inline-size: 100%;
		min-block-size: 44px;
		margin: 0;
		accent-color: var(--interactive-primary);
	}
</style>
