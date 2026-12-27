<script lang="ts">
	// Moneda de la equivalencia orientativa (ID-FR-017 y 018; BE-FR-122). Formulario nativo a `/preferencias?/moneda`, sin
	// JavaScript: una lista y un botón. Debajo, la nota con la fecha del tipo cuando hay una cifra a la vista. El cobro es
	// siempre en euros. Teclado: `<select>` y botón nativos. Temas: tokens de `Select` y `Button`.
	import Button from '../ui/Button.svelte';
	import Select from '../ui/Select.svelte';
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';

	interface Props {
		/** `auto` (según el navegador), `none` (solo euros) o un código ISO 4217. */
		selected: string;
		/** Códigos con tipo vigente. */
		options: readonly string[];
		note: { readonly currency: string; readonly date: string } | null;
		redirectTo: string;
		formatTag: string;
		/** `center` en las páginas centradas (precios); en el panel va alineado con las tarjetas. */
		align?: 'start' | 'center';
	}

	let { selected, options, note, redirectTo, formatTag, align = 'start' }: Props = $props();

	const names = $derived(new Intl.DisplayNames([getLocale()], { type: 'currency' }));
	const choices = $derived([
		{ value: 'auto', label: m.currency_auto() },
		{ value: 'none', label: m.currency_none() },
		...options.map((code) => ({ value: code, label: `${code} · ${names.of(code) ?? code}` }))
	]);
</script>

<div class="currency" class:center={align === 'center'}>
	<form method="POST" action="/preferencias?/moneda">
		<input type="hidden" name="redirectTo" value={redirectTo} />
		<div class="select">
			<Select
				id="moneda-orientativa"
				help={{ purpose: m.help_currency_purpose(), effects: m.help_currency_effects() }}
				name="currency"
				label={m.currency_label()}
				options={choices}
				value={selected}
			/>
		</div>
		<Button type="submit" variant="secondary">{m.currency_submit()}</Button>
	</form>
	{#if note !== null}
		<p>
			{m.currency_note({ currency: note.currency, date: formatDate(note.date, formatTag) })}
		</p>
	{/if}
</div>

<style>
	.currency {
		display: grid;
		gap: var(--space-2);
	}

	.center {
		text-align: center;
	}

	.center form {
		justify-content: center;
	}

	form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-3);
	}

	/* La lista se encoge con la pantalla: los nombres largos no desbordan a 320 px. */
	.select {
		width: min(100%, 20rem);
		min-width: 0;
		text-align: start;
	}

	p {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}
</style>
