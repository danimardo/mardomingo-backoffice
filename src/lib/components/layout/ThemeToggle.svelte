<script lang="ts">
	// Selector de tema (UX-TEMA; DS-03). Es un formulario que envía a `/preferencias?/tema`: con JavaScript, la página se
	// actualiza sin recargar. La opción actual va marcada con `aria-pressed`. Dos aspectos: segmentado compacto (pie) y
	// tarjetas con ayuda (`/preferencias`). En los dos cada opción es un botón de envío: un solo clic, sin botón «Guardar».
	import { enhance } from '$app/forms';
	import type { Theme } from '$lib/appearance/preferences';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		current: Theme;
		redirectTo: string;
		variant?: 'segmented' | 'cards';
	}

	let { current, redirectTo, variant = 'segmented' }: Props = $props();

	const options: readonly {
		readonly value: Theme;
		readonly label: () => string;
		readonly help: () => string;
	}[] = [
		{ value: 'system', label: m.theme_system, help: m.theme_system_help },
		{ value: 'light', label: m.theme_light, help: m.theme_light_help },
		{ value: 'dark', label: m.theme_dark, help: m.theme_dark_help }
	];
</script>

<form method="POST" action="/preferencias?/tema" use:enhance>
	<fieldset class="group {variant}">
		<legend class="sr-only">{m.theme_group()}</legend>
		<input type="hidden" name="redirectTo" value={redirectTo} />
		{#each options as option (option.value)}
			<button
				type="submit"
				name="theme"
				value={option.value}
				aria-pressed={option.value === current}
				class:current={option.value === current}
				aria-label={variant === 'cards' ? option.label() : undefined}
				aria-describedby={variant === 'cards' ? `theme-help-${option.value}` : undefined}
			>
				{#if variant === 'cards'}
					<span class="dot" aria-hidden="true"></span>
					<span class="text">
						<strong>{option.label()}</strong>
						<small id="theme-help-{option.value}">{option.help()}</small>
					</span>
				{:else}
					{option.label()}
				{/if}
			</button>
		{/each}
	</fieldset>
</form>

<style>
	.group {
		display: inline-flex;
		gap: var(--space-1);
		margin: 0;
		padding: var(--space-1);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--surface-solid-card);
	}

	/* El grupo mide 44 px (relleno y borde incluidos), como el selector de idioma del pie. Se fija en los botones: un
	   `fieldset` no reparte bien un alto mínimo entre sus hijos. */
	.segmented button {
		min-height: calc(44px - 2 * var(--space-1) - 2px);
	}

	/* Tarjetas seleccionables: tres en fila y apiladas en móvil. */
	.cards {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-3);
		padding: 0;
		border: 0;
		background: none;
		min-inline-size: 0;
	}

	.cards button,
	.cards button.current {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-lg);
		background: var(--surface-raised);
		color: var(--color-text-primary);
		font-size: var(--font-size-md);
		text-align: left;
	}

	.cards button.current {
		border-color: var(--interactive-primary);
		background: var(--surface-selected);
	}

	.text {
		display: grid;
		min-width: 0;
	}

	small {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-body);
		color: var(--color-text-secondary);
	}

	.dot {
		flex: none;
		box-sizing: border-box;
		inline-size: 1.25rem;
		block-size: 1.25rem;
		border: 1px solid var(--border-strong);
		border-radius: 50%;
		background: var(--surface-raised);
	}

	.current .dot {
		border: 0.375rem solid var(--interactive-primary);
		background: var(--color-on-primary);
	}

	@media (max-width: 43.75rem) {
		.cards {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (forced-colors: active) {
		.cards button.current {
			border: 2px solid Highlight;
		}

		.current .dot {
			border-color: Highlight;
		}

		/* El fondo de la opción activa desaparece con colores forzados: la marca un borde del sistema. */
		.segmented button.current {
			border: 2px solid Highlight;
		}
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	button {
		padding: var(--space-1) var(--space-3);
		border: none;
		border-radius: var(--radius-lg);
		background: transparent;
		color: var(--color-text-secondary);
		font: inherit;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		cursor: pointer;
	}

	button.current {
		background: var(--surface-button-primary);
		color: var(--color-on-primary);
	}

	button:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
</style>
