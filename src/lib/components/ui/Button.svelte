<!-- @promovido-de buttons/Button.svelte -->
<script lang="ts">
	// Botón del sistema de diseño (DS-10). Es un `<button>` dentro de un formulario, o un `<a>` con `href`.
	// Objetivo táctil de 44 × 44 px como mínimo, foco visible y `aria-busy` durante un envío. Sin reglas de
	// «aspecto nativo»: el cursor, la selección y el subrayado son los del navegador.
	import type { Snippet } from 'svelte';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

	interface Props {
		variant?: Variant;
		/** `sm`: más compacto con puntero fino; en pantallas táctiles sigue midiendo 44 px (política de 16.5). */
		size?: 'md' | 'sm';
		/** Ocupa todo el ancho disponible. */
		block?: boolean;
		/** Si se da, el control es un enlace; el llamador debe pasar la ruta ya resuelta. */
		href?: string;
		/** Con `href`, el enlace descarga el fichero y el router de SvelteKit no lo intercepta (WebKit en Linux no emitía la descarga). */
		download?: boolean;
		type?: 'button' | 'submit' | 'reset';
		name?: string;
		value?: string;
		formaction?: string;
		/** Id del formulario al que pertenece el botón cuando está fuera de él (paginación de filtros). */
		form?: string;
		disabled?: boolean;
		busy?: boolean;
		/** Estado de «opción actual» de un grupo de botones (`aria-pressed`). */
		pressed?: boolean;
		children: Snippet;
		icon?: Snippet;
	}

	let {
		variant = 'secondary',
		size = 'md',
		block = false,
		href,
		download = false,
		type = 'button',
		name,
		value,
		formaction,
		form,
		disabled = false,
		busy = false,
		pressed,
		children,
		icon
	}: Props = $props();
</script>

{#if href !== undefined}
	<!-- eslint-disable svelte/no-navigation-without-resolve --  -->
	<a
		class="button {variant} {size}"
		class:block
		class:busy
		href={disabled ? undefined : href}
		download={download ? '' : undefined}
		aria-disabled={disabled ? 'true' : undefined}
		aria-busy={busy ? 'true' : undefined}
		tabindex={disabled ? -1 : undefined}
	>
		{#if icon !== undefined}<span class="icon" aria-hidden="true">{@render icon()}</span>{/if}
		<span class="label">{@render children()}</span>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button
		class="button {variant} {size}"
		class:block
		class:busy
		{type}
		{name}
		{value}
		{formaction}
		{form}
		{disabled}
		aria-busy={busy ? 'true' : undefined}
		aria-pressed={pressed}
	>
		{#if icon !== undefined}<span class="icon" aria-hidden="true">{@render icon()}</span>{/if}
		<span class="label">{@render children()}</span>
	</button>
{/if}

<style>
	.button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		min-height: 44px;
		min-width: 44px;
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-md);
		font-family: var(--font-ui);
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-control);
		line-height: 1.2;
		text-decoration: none;
		/* El texto puede partirse en varias líneas: en 320 px un enlace largo no debe desbordar la página (UX, E2E de 320 px). */
		max-width: 100%;
		transition:
			background var(--duration-base) var(--ease-standard),
			box-shadow var(--duration-base) var(--ease-standard),
			transform var(--duration-base) var(--ease-standard);
	}

	.button:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	.button[disabled],
	.button[aria-disabled='true'] {
		opacity: 0.5;
		pointer-events: none;
	}

	.button.busy {
		opacity: 0.8;
	}

	.primary {
		color: var(--color-button-primary-text);
		background: var(--gradient-button-primary);
		border: 1px solid var(--border-button-primary);
		box-shadow: var(--shadow-button-primary);
	}

	.primary:hover {
		background: var(--gradient-button-primary-hover);
		box-shadow: var(--shadow-button-primary-hover);
	}

	.secondary {
		color: var(--color-text-secondary);
		background: var(--surface-secondary);
		border: 1px solid var(--border-default);
		backdrop-filter: blur(var(--blur-card));
		-webkit-backdrop-filter: blur(var(--blur-card));
	}

	.secondary:hover {
		background: var(--surface-secondary-hover);
		border-color: var(--border-hover);
	}

	/* Sin soporte de backdrop-filter, el secundario se vuelve opaco (material de tarjeta). */
	@supports not (backdrop-filter: blur(1px)) {
		.secondary {
			background: var(--surface-solid-card);
		}
	}

	/* Dentro de una tarjeta o de otra superficie no hay cristal anidado (principio XIII). Además, cada desenfoque de más se
	   vuelve a calcular en cada repintado: sin GPU, el resumen del panel no respondía a tiempo en WebKit. */
	:global(.card) .secondary,
	:global([data-surface]) .secondary {
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
	}

	.ghost {
		color: var(--color-accent);
		background: transparent;
		border: 1px solid transparent;
		font-weight: var(--font-weight-subtitle);
	}

	.ghost:hover {
		color: var(--color-accent-hover);
	}

	/* Peligro: solo para borrados. Contorno y texto de peligro sobre fondo transparente. */
	.danger {
		color: var(--color-danger);
		background: transparent;
		border: 1px solid var(--color-danger);
	}

	.danger:hover {
		background: var(--color-danger-soft);
	}

	.block {
		width: 100%;
	}

	@media (pointer: fine) {
		.sm {
			min-height: 36px;
			padding: var(--space-1) var(--space-3);
			font-size: var(--font-size-sm);
		}
	}

	.button:active:not([disabled]) {
		transform: scale(0.985);
	}

	/* Con colores forzados, un botón deshabilitado usa el color del sistema, sin el degradado propio. */
	@media (forced-colors: active) {
		.button[disabled],
		.button[aria-disabled='true'] {
			opacity: 1;
			background: ButtonFace;
			border: 1px solid GrayText;
			color: GrayText;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.button {
			transition: none;
		}

		.button:active:not([disabled]) {
			transform: none;
		}
	}
</style>
