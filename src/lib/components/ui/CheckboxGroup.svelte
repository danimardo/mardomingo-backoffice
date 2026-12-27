<script lang="ts">
	// Estados: sin marcar por defecto; con error, el texto del error va enlazado al grupo. Teclado: casillas nativas (Tab y
	// Espacio). Temas: colores de tokens en claro y oscuro. Efectos reducidos: sin transiciones ni cristal propios.
	// Grupo de casillas (DS-06; T302). Un `fieldset` con su `legend`; ninguna casilla viene marcada salvo que el llamador la marque.
	// Cada casilla tiene su propia etiqueta. El error del grupo se anuncia con texto, nunca solo con color (§16.10).
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';
	import Icon from './Icon.svelte';

	export interface GroupOption {
		value: string;
		label: string;
	}

	interface Props {
		id: string;
		name: string;
		legend: string;
		options: readonly GroupOption[];
		selected?: string[];
		/** Aviso o ayuda del grupo: se pinta dentro del `fieldset` y el grupo lo describe (aria-describedby). */
		description?: string;
		error?: string;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
	}

	let {
		id,
		name,
		legend,
		options,
		selected = $bindable([]),
		description = '',
		error = '',
		help
	}: Props = $props();

	const describedBy = $derived(
		[description !== '' ? `${id}-desc` : '', error !== '' ? `${id}-error` : ''].filter(
			(part) => part !== ''
		)
	);
</script>

<div class="group-wrap" class:has-help={help !== undefined}>
	<fieldset
		class="group"
		aria-describedby={describedBy.length > 0 ? describedBy.join(' ') : undefined}
	>
		<legend>{legend}</legend>
		{#if description !== ''}
			<p id="{id}-desc" class="message description">{description}</p>
		{/if}
		{#each options as option (option.value)}
			<label class="option">
				<input
					type="checkbox"
					{name}
					value={option.value}
					bind:group={selected}
					aria-invalid={error !== '' ? 'true' : undefined}
				/>
				<span>{option.label}</span>
			</label>
		{/each}
		{#if error !== ''}
			<p id="{id}-error" class="message error">
				<Icon name="alert-triangle" size={16} />
				<span>{error}</span>
			</p>
		{/if}
	</fieldset>
	{#if help !== undefined}
		<div class="group-help"><FieldHelp {id} subject={legend} {help} /></div>
	{/if}
</div>

<style>
	.group-wrap {
		position: relative;
		min-width: 0;
	}

	/* El «?» va en la esquina del grupo: dentro de `legend` entraría en el nombre del grupo. */
	.group-help {
		position: absolute;
		inset-block-start: 0;
		inset-inline-end: 0;
		display: flex;
		padding-block-start: var(--space-4);
	}

	.has-help legend {
		padding-inline-end: var(--space-12);
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		border: none;
		font-family: var(--font-ui);
	}

	legend {
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
		padding: 0;
		margin-bottom: var(--space-2);
	}

	.option {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 44px;
		cursor: pointer;
	}

	.option input {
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

	.option input::after {
		content: '';
		width: 0.375rem;
		height: 0.6875rem;
		border: solid var(--color-on-primary);
		border-width: 0 2px 2px 0;
		transform: rotate(45deg) translate(-1px, -1px);
		opacity: 0;
	}

	.option input:checked {
		background: var(--interactive-primary);
		border-color: var(--interactive-primary);
	}

	.option input:checked::after {
		opacity: 1;
	}

	.option input:focus-visible {
		outline: 3px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	.option input[aria-invalid='true'] {
		border-color: var(--border-field-error);
	}

	.option input:disabled {
		opacity: 0.5;
	}

	/* Colores forzados: el navegador quita fondos, así que la marca y el borde usan los colores del sistema. */
	@media (forced-colors: active) {
		.option input:checked {
			forced-color-adjust: none;
			background: Highlight;
			border-color: Highlight;
		}

		.option input:checked::after {
			border-color: HighlightText;
		}
	}

	.message {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--font-size-sm);
	}

	.description {
		color: var(--color-text-secondary);
	}

	.error {
		color: var(--color-danger);
	}
</style>
