<!-- @promovido-de forms/FileUpload.svelte -->
<script lang="ts">
	// Campo de fichero (DS-10): zona con borde discontinuo y un botón «Elegir fichero» visible. Es un
	// `<input type="file">` nativo: funciona sin JavaScript, con teclado y con lectores de pantalla, y el navegador
	// muestra el nombre del fichero elegido. Etiqueta, ayuda y error se enlazan con `aria-describedby`; el error se
	// indica con texto y con icono, nunca solo con color (§16.10).
	import type { HelpContent } from '$lib/shared/help';
	import FieldHelp from './FieldHelp.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		id: string;
		name: string;
		label: string;
		/** Texto del botón (`::file-selector-button`) y del vacío lo pone el navegador; aquí solo se enlaza la ayuda. */
		accept?: string;
		hint?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		/** Ayuda «?» del campo (spec 011). */
		help?: HelpContent | undefined;
	}

	let {
		id,
		name,
		label,
		accept,
		hint = '',
		error = '',
		required = false,
		disabled = false,
		help
	}: Props = $props();

	const describedBy = $derived(
		[hint !== '' ? `${id}-hint` : '', error !== '' ? `${id}-error` : '']
			.filter(Boolean)
			.join(' ') || undefined
	);
</script>

<div class="field" class:disabled data-field>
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
		type="file"
		{accept}
		{required}
		{disabled}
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
		box-sizing: border-box;
		inline-size: 100%;
		min-height: 64px;
		padding: var(--space-3);
		border-radius: var(--radius-sm);
		border: 2px dashed var(--border-field);
		background: var(--surface-field);
		color: var(--color-text-primary);
		font-family: var(--font-ui);
		font-size: var(--font-size-md);
		cursor: pointer;
		transition:
			background var(--duration-fast) var(--ease-standard),
			border-color var(--duration-fast) var(--ease-standard),
			box-shadow var(--duration-fast) var(--ease-standard);
	}

	.control::file-selector-button {
		min-height: 44px;
		margin-inline-end: var(--space-3);
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-default);
		background: var(--surface-secondary);
		color: var(--color-text-secondary);
		font-family: var(--font-ui);
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-control);
		cursor: pointer;
	}

	.control::file-selector-button:hover {
		background: var(--surface-secondary-hover);
		border-color: var(--border-hover);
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
		cursor: not-allowed;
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
