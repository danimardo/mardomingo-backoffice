<script lang="ts">
	// Fichero de la foto con encuadre circular (spec 011, research R6). Sin JavaScript queda el campo de fichero nativo y el
	// servidor recorta el centro. Con JavaScript, la imagen elegida se dibuja en un lienzo (sin direcciones `blob:`), se mueve
	// arrastrando o con las flechas y se acerca con el deslizador; se envía el fichero original y tres enteros del encuadre.
	import FieldHelp from '$lib/components/ui/FieldHelp.svelte';
	import FileField from '$lib/components/ui/FileField.svelte';
	import { photoFileHelp, photoZoomHelp } from '$lib/help/photo';
	import * as m from '$lib/paraglide/messages.js';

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

	async function choose(file: File | undefined): Promise<void> {
		bitmap?.close();
		bitmap = null;
		if (file === undefined || typeof createImageBitmap !== 'function') return;
		let loaded: ImageBitmap;
		try {
			loaded = await createImageBitmap(file);
		} catch {
			// No es una imagen que el navegador lea: sin encuadre; el servidor dirá por qué no vale.
			return;
		}
		zoom = 1;
		centre = { x: loaded.width / 2, y: loaded.height / 2 };
		bitmap = loaded;
	}

	function watchFile(node: HTMLElement) {
		const onChange = (event: Event): void => {
			const input = event.target;
			if (input instanceof HTMLInputElement && input.type === 'file') {
				void choose(input.files?.[0]);
			}
		};
		node.addEventListener('change', onChange);
		return () => {
			node.removeEventListener('change', onChange);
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
