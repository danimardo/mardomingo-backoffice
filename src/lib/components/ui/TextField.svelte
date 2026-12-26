<!-- @promovido-de forms/Input.svelte -->
<script lang="ts">
	// Campo de texto (DS-10): etiqueta visible, ayuda o error enlazados con `aria-describedby`, `aria-invalid` y
	// `autocomplete`. Sin altura fija: el campo crece con el texto y la ampliación del navegador. El error se
	// indica con texto y con icono, nunca solo con color (§16.10).
	import type { HTMLInputAttributes } from 'svelte/elements';
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		id: string;
		name: string;
		label: string;
		value?: string;
		type?: 'text' | 'email' | 'password' | 'search' | 'date';
		autocomplete?: HTMLInputAttributes['autocomplete'];
		/** Teclado que sugiere el móvil (UXEF FORM-008): `numeric` para importes y códigos, `email`, etc. No cambia el tipo. */
		inputmode?: HTMLInputAttributes['inputmode'];
		hint?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		/** Anchura proporcional al contenido esperado (UXEF FORM-004): `short` para códigos, `medium` para nombres cortos; en pantallas estrechas ocupa todo el ancho. */
		width?: 'short' | 'medium' | 'full';
		/** Longitud máxima que el navegador deja escribir (p. ej. el motivo, C-55); sin valor, no hay límite. */
		maxlength?: number;
		/** Idioma del texto que se escribe, cuando no es el de la página (ID-FR-005). */
		lang?: string | undefined;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
	}

	let {
		id,
		name,
		label,
		value = $bindable(''),
		type = 'text',
		autocomplete,
		inputmode,
		hint = '',
		error = '',
		required = false,
		disabled = false,
		width = 'full',
		maxlength,
		lang,
		help
	}: Props = $props();

	// La ayuda se queda junto al campo aunque haya un error (UXEF FORM-006): el campo se describe con las dos.
	const describedBy = $derived(
		[hint !== '' ? `${id}-hint` : '', error !== '' ? `${id}-error` : '']
			.filter(Boolean)
			.join(' ') || undefined
	);
</script>

<div class="field {width}" class:disabled data-field>
	<div class="label-row" data-part="label">
		<label class="label" for={id}>
			{label}
			{#if required}<span aria-hidden="true">*</span>{/if}
		</label>
		{#if help !== undefined}<FieldHelp {id} subject={label} {help} />{/if}
	</div>
	<input
		class="control"
		data-part="control"
		class:invalid={error !== ''}
		{id}
		{name}
		{type}
		{autocomplete}
		{inputmode}
		{required}
		{disabled}
		{maxlength}
		{lang}
		bind:value
		aria-invalid={error !== '' ? 'true' : undefined}
		aria-describedby={describedBy}
	/>
	{#if hint !== ''}
		<p id="{id}-hint" class="message" data-part="hint">{hint}</p>
	{/if}
	{#if error !== ''}
		<p id="{id}-error" class="message error" data-part="error">
			<Icon name="alert-triangle" size={16} />
			<span>{error}</span>
		</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		font-family: var(--font-ui);
	}

	.field.short {
		max-inline-size: 10rem;
	}

	.field.medium {
		max-inline-size: 20rem;
	}

	.label-row {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		min-width: 0;
	}

	.label {
		min-width: 0;
		/* En un campo corto, una palabra larga de otro idioma se parte en vez de salirse (spec 007). */
		overflow-wrap: anywhere;
		hyphens: auto;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
	}

	/* En móvil el campo va en una sola columna: las palabras no se parten con guiones. */
	@media (max-width: 43.75rem) {
		.label {
			hyphens: manual;
		}
	}

	.control {
		min-height: 44px;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-md);
		border: 1px solid var(--border-field);
		background: var(--surface-field);
		color: var(--color-text-primary);
		font-family: var(--font-ui);
		font-size: var(--font-size-md);
		transition:
			background var(--duration-fast) var(--ease-standard),
			border-color var(--duration-fast) var(--ease-standard),
			box-shadow var(--duration-fast) var(--ease-standard);
	}

	.control::placeholder {
		color: var(--color-field-placeholder);
	}

	.control:hover {
		background: var(--surface-field-hover);
		border-color: var(--border-field-hover);
	}

	.control:focus-visible {
		outline: none;
		border-color: var(--border-field-focus);
		box-shadow: var(--shadow-field-focus);
	}

	.control.invalid {
		border-color: var(--border-field-error);
	}

	.control.invalid:focus-visible {
		box-shadow: var(--shadow-field-error);
	}

	.control:disabled {
		background: var(--surface-field-disabled);
		opacity: 0.7;
	}

	.message {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-muted);
	}

	.message.error {
		color: var(--color-danger);
	}

	@media (prefers-reduced-motion: reduce) {
		.control {
			transition: none;
		}
	}
</style>
