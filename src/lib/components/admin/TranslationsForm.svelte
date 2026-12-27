<script lang="ts">
	import { confirmHelp, reasonHelp } from '$lib/help/admin-common';
	// Formulario «Otros idiomas» de la administración (spec 007, ID-FR-021): campos plegados por idioma, motivo y confirmación.
	// Sustituye todas las traducciones del elemento; el texto en español se edita en su formulario. Sin JavaScript funciona igual.
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import TranslationFields from '$lib/components/ui/TranslationFields.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { reasonFieldOf, REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import { writtenTranslationsOf } from '$lib/schemas/common/written-translations';
	import type { Translations } from '$lib/shared/translations';

	interface Props {
		/** Acción del formulario, por ejemplo `?/guardarTraducciones`. */
		action: string;
		/** Identifica el formulario en la respuesta; también es el prefijo de sus id. */
		scope: string;
		fields: readonly { key: string; label: string; maxlength: number }[];
		values: Translations;
		/** Respuesta de la última acción de la página. */
		form: unknown;
		hidden?: Readonly<Record<string, string>>;
	}

	let { action, scope, fields, values, form, hidden = {} }: Props = $props();
	const prefix = $derived(scope.replaceAll(':', '-'));
	const written = $derived(writtenTranslationsOf(form, scope));
</script>

<form method="POST" {action}>
	{#each Object.entries(hidden) as [name, value] (name)}
		<input type="hidden" {name} {value} />
	{/each}
	<p>{m.admin_translations_hint()}</p>
	<TranslationFields idPrefix={prefix} {fields} values={written ?? values} />
	<FormGrid>
		<div data-span="8">
			<TextField
				id={`${prefix}-motivo`}
				help={reasonHelp()}
				name="motivo"
				label={m.admin_translations_reason()}
				required
				maxlength={REASON_MAX_LENGTH}
				{...reasonFieldOf(form, scope)}
			/>
		</div>
		<div data-span="4" data-align="end">
			<Checkbox
				id={`${prefix}-confirmado`}
				helpSubject={m.admin_translations_confirm()}
				help={confirmHelp()}
				name="confirmado"
				value="true">{m.admin_translations_confirm()}</Checkbox
			>
		</div>
		<div data-actions>
			<Button type="submit" variant="secondary">{m.admin_translations_save()}</Button>
		</div>
	</FormGrid>
</form>
