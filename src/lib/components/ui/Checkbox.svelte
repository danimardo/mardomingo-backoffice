<!-- @promovido-de forms/Checkbox.svelte -->
<script lang="ts">
	// Casilla obligatoria o no: nunca premarcada. La etiqueta es el texto de la casilla (con sus enlaces, si los tiene).
	import type { Snippet } from 'svelte';
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';

	interface Props {
		id: string;
		name: string;
		/** Valor que se envía si la casilla está marcada (por defecto, `on`). */
		value?: string;
		checked?: boolean;
		error?: string;
		required?: boolean;
		children: Snippet;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
		/** Nombre corto de la casilla para el botón de ayuda; obligatorio con `help` (el texto de la casilla puede llevar enlaces). */
		helpSubject?: string;
	}

	let {
		id,
		name,
		value,
		checked = $bindable(false),
		error = '',
		required = false,
		children,
		help,
		helpSubject = ''
	}: Props = $props();
</script>

<div class="checkbox" class:with-help={help !== undefined}>
	<input
		{id}
		{name}
		value={value ?? 'on'}
		type="checkbox"
		bind:checked
		{required}
		aria-invalid={error !== '' ? 'true' : undefined}
		aria-describedby={error !== '' ? `${id}-error` : undefined}
	/>
	<label for={id}>{@render children()}</label>
	{#if help !== undefined}<FieldHelp {id} subject={helpSubject} {help} />{/if}
	{#if error !== ''}
		<p id="{id}-error" class="error">{error}</p>
	{/if}
</div>

<style>
	/* La etiqueta es la zona de pulsación: 44 px de alto sin mover la maquetación (T361; 16.5). */
	label {
		padding-block: 12px;
		margin-block: -12px;
	}

	.checkbox {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem;
		align-items: start;
	}
	/* El «?» sigue al texto de la casilla, no se va al borde del formulario. */
	.checkbox.with-help {
		/* Nunca más estrecho que la palabra más larga: en una columna estrecha el «?» no puede pisar el texto. */
		grid-template-columns: auto minmax(min-content, auto) auto;
		justify-content: start;
	}
	input {
		/* Casilla con el color de marca (RD-FR-05): `appearance: none` y la marca se dibuja con un pseudoelemento, sin icono.
		   24 px: mínimo de objetivo táctil (WCAG 2.2 AA). */
		appearance: none;
		-webkit-appearance: none;
		display: grid;
		place-content: center;
		flex: none;
		width: 1.5rem;
		height: 1.5rem;
		margin: 0;
		border: 1.5px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: var(--surface-raised);
	}

	input::after {
		content: '';
		width: 0.375rem;
		height: 0.6875rem;
		border: solid var(--color-on-primary);
		border-width: 0 2px 2px 0;
		transform: rotate(45deg) translate(-1px, -1px);
		opacity: 0;
	}

	input:checked {
		background: var(--interactive-primary);
		border-color: var(--interactive-primary);
	}

	input:checked::after {
		opacity: 1;
	}

	input:focus-visible {
		outline: 3px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	input[aria-invalid='true'] {
		border-color: var(--border-field-error);
	}

	input:disabled {
		opacity: 0.5;
	}

	/* Colores forzados: el navegador quita fondos, así que la marca y el borde usan los colores del sistema. */
	@media (forced-colors: active) {
		input:checked {
			forced-color-adjust: none;
			background: Highlight;
			border-color: Highlight;
		}

		input:checked::after {
			border-color: HighlightText;
		}
	}

	.error {
		grid-column: 2 / -1;
		margin: 0;
		color: var(--color-danger);
	}
</style>
