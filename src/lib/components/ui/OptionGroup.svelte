<!-- @promovido-de forms/Radio.svelte -->
<script lang="ts">
	// Estados: la opción de `value` aparece marcada; sin valor, ninguna. Teclado: radios nativos (Tab entra y las flechas
	// cambian la opción), sin JavaScript. Temas: colores de tokens en claro y oscuro. Efectos reducidos: sin transiciones.
	// Grupo de opciones nativo (DS-06; T255): `fieldset` con `legend` y radios reales, navegables con teclado sin JavaScript.
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';

	let {
		name,
		legend,
		options,
		value = '',
		help
	}: {
		name: string;
		legend: string;
		options: readonly { readonly value: string; readonly label: string }[];
		value?: string;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
	} = $props();
</script>

<div class="group-wrap" class:has-help={help !== undefined}>
	<fieldset>
		<legend>{legend}</legend>
		{#each options as option (option.value)}
			<label class="option">
				<input type="radio" {name} value={option.value} checked={option.value === value} />
				<span>{option.label}</span>
			</label>
		{/each}
	</fieldset>
	{#if help !== undefined}
		<div class="group-help"><FieldHelp id={name} subject={legend} {help} /></div>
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

	/* Opciones como tarjetas seleccionables en rejilla (RD-FR-11); la elegida usa `--surface-selected` y el borde de marca. */
	fieldset {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: var(--space-3);
		margin: 0;
		border: none;
		padding: 0;
	}

	legend {
		padding: 0;
		margin-block-end: var(--space-2);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
	}

	.option {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 44px;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-lg);
		background: var(--surface-raised);
		cursor: pointer;
	}

	.option:hover {
		border-color: var(--border-hover);
	}

	.option:has(input:checked) {
		background: var(--surface-selected);
		border-color: var(--interactive-primary);
	}

	.option:has(input:focus-visible) {
		outline: 3px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	.option input {
		accent-color: var(--interactive-primary);
		inline-size: 1.25rem;
		block-size: 1.25rem;
		margin: 0;
	}

	@media (forced-colors: active) {
		.option:has(input:checked) {
			border-color: Highlight;
			border-width: 2px;
		}
	}
</style>
