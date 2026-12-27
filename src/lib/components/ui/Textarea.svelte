<script lang="ts">
	// Campo de texto multilínea (DS-10; F-020): mismas reglas que `TextField`: etiqueta visible, ayuda o error enlazados con
	// `aria-describedby`, `aria-invalid`, anchura proporcional y estados con los tokens del sistema. Sin altura fija: `rows`
	// fija el mínimo y el usuario puede redimensionar en vertical. El error se indica con texto y con icono, nunca solo con
	// color (§16.10). Sin JavaScript el valor viaja en el formulario y se devuelve en `value` tras un fallo.
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		id: string;
		name: string;
		label: string;
		value?: string;
		hint?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		/** Líneas visibles de partida (no limita lo que se puede escribir). */
		rows?: number;
		/** Anchura proporcional al contenido esperado (UXEF FORM-004). */
		width?: 'short' | 'medium' | 'full';
		/** Longitud máxima que el navegador deja escribir; sin valor, no hay límite. */
		maxlength?: number;
		/** JSON o Markdown: tipografía monoespaciada. */
		mono?: boolean;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
	}

	let {
		id,
		name,
		label,
		value = $bindable(''),
		hint = '',
		error = '',
		required = false,
		disabled = false,
		rows = 6,
		width = 'full',
		maxlength,
		mono = false,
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
	<textarea
		class="control"
		data-part="control"
		class:mono
		class:invalid={error !== ''}
		{id}
		{name}
		{rows}
		{required}
		{disabled}
		{maxlength}
		bind:value
		aria-invalid={error !== '' ? 'true' : undefined}
		aria-describedby={describedBy}></textarea>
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
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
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
		resize: vertical;
		transition:
			background var(--duration-fast) var(--ease-standard),
			border-color var(--duration-fast) var(--ease-standard),
			box-shadow var(--duration-fast) var(--ease-standard);
	}

	.mono {
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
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
