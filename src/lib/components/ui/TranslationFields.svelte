<script lang="ts">
	// Campos «Otros idiomas» de un contenido de administración (spec 007, ID-FR-021): un bloque plegado por idioma, con su nombre
	// en su propia lengua. Solo compone los campos; el formulario, el motivo y la confirmación los pone quien llama. Sin
	// JavaScript funciona igual.
	import { LOCALE_NAMES } from '$lib/shared/locale';
	import {
		TRANSLATION_LOCALES,
		translationInputName,
		type Translations
	} from '$lib/shared/translations';
	import FormGrid from './FormGrid.svelte';
	import type { HelpContent } from '$lib/shared/help';
	import TextField from './TextField.svelte';

	interface Field {
		readonly key: string;
		readonly label: string;
		readonly maxlength: number;
		/** Ayuda «?» del campo (spec 011). */
		readonly help?: HelpContent | undefined;
	}

	interface Props {
		/** Prefijo de los id: único en la página. */
		idPrefix: string;
		fields: readonly Field[];
		/** Lo guardado, o lo escrito antes de un fallo. */
		values: Translations;
	}

	let { idPrefix, fields, values }: Props = $props();
</script>

{#each TRANSLATION_LOCALES as locale (locale)}
	<details>
		<summary lang={locale}>{LOCALE_NAMES[locale]}</summary>
		<FormGrid>
			{#each fields as field (field.key)}
				<div data-span="12">
					<TextField
						id={`${idPrefix}-${locale}-${field.key}`}
						name={translationInputName(locale, field.key)}
						label={field.label}
						value={values[locale]?.[field.key] ?? ''}
						maxlength={field.maxlength}
						lang={locale}
						help={field.help}
					/>
				</div>
			{/each}
		</FormGrid>
	</details>
{/each}

<style>
	summary {
		display: flex;
		align-items: center;
		min-height: 44px;
		gap: var(--space-3);
		cursor: pointer;
		font-family: var(--font-ui);
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	/* Indicador de desplegable: `display: flex` quita el marcador nativo. */
	summary::before {
		content: '';
		inline-size: 0.45em;
		block-size: 0.45em;
		border-block-start: 2px solid currentcolor;
		border-inline-end: 2px solid currentcolor;
		transform: rotate(45deg);
	}

	details[open] > summary::before {
		transform: rotate(135deg);
	}

	details[open] {
		padding-block-end: var(--space-4);
	}
</style>
