<script lang="ts">
	// Primeros pasos del resumen del panel (spec 011, BE-FR-129): cuatro pasos, cada uno con su estado escrito y su acción.
	// Cerrarla es un formulario normal, así que funciona sin JavaScript.
	import { resolve } from '$app/paths';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { onboardingCardHelp } from '$lib/help/panel-cards';
	import * as m from '$lib/paraglide/messages.js';

	type Step = 'done' | 'pending' | 'unavailable';

	interface Props {
		readonly download: Step;
		readonly appLogin: Step;
		readonly firstOperation: Step;
		readonly purchase: Step;
		/** Enlace de la única app con descarga; `null` si hay varias, y entonces se va a la lista de apps. */
		readonly downloadUrl: string | null;
	}

	let { download, appLogin, firstOperation, purchase, downloadUrl }: Props = $props();

	const STATES: Readonly<Record<Step, () => string>> = {
		done: m.onboarding_done,
		pending: m.onboarding_pending,
		unavailable: m.onboarding_unavailable
	};

	interface Row {
		readonly label: string;
		readonly state: Step;
		readonly note: string;
		readonly action: { readonly label: string; readonly href: string } | null;
	}

	const rows = $derived.by((): readonly Row[] => {
		const apps = resolve('/panel/apps');
		return [
			{
				label: m.onboarding_step_download(),
				state: download,
				note: download === 'unavailable' ? m.onboarding_download_unavailable() : '',
				action:
					download === 'pending'
						? { label: m.onboarding_download_action(), href: downloadUrl ?? apps }
						: null
			},
			{
				label: m.onboarding_step_app_login(),
				state: appLogin,
				note: '',
				action: appLogin === 'pending' ? { label: m.onboarding_apps_action(), href: apps } : null
			},
			{
				label: m.onboarding_step_first_operation(),
				state: firstOperation,
				note: firstOperation === 'pending' ? m.onboarding_operation_hint() : '',
				action: null
			},
			{
				label: m.onboarding_step_purchase(),
				state: purchase,
				note: purchase === 'unavailable' ? m.onboarding_purchase_unavailable() : '',
				action:
					purchase === 'pending'
						? { label: m.onboarding_purchase_action(), href: resolve('/panel/comprar') }
						: null
			}
		];
	});
</script>

<Card id="primeros-pasos" title={m.onboarding_title()} help={onboardingCardHelp()}>
	<ol class="steps">
		{#each rows as row (row.label)}
			<li class={row.state}>
				<span class="mark" aria-hidden="true">
					{#if row.state === 'done'}<Icon name="check" size={16} />{/if}
				</span>
				<div class="body">
					<p class="label">{row.label}</p>
					<p class="state">{STATES[row.state]()}</p>
					{#if row.note !== ''}<p class="note">{row.note}</p>{/if}
				</div>
				{#if row.action !== null}
					<div class="action">
						<Button href={row.action.href} variant="secondary" size="sm">{row.action.label}</Button>
					</div>
				{/if}
			</li>
		{/each}
	</ol>
	<form method="POST" action="?/cerrarPrimerosPasos">
		<Button type="submit" variant="secondary" size="sm">{m.onboarding_dismiss()}</Button>
	</form>
</Card>

<style>
	.steps {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-2) var(--space-3);
	}

	.mark {
		display: grid;
		place-items: center;
		align-self: start;
		inline-size: 1.25rem;
		block-size: 1.25rem;
		border: 1.5px solid var(--border-strong);
		border-radius: 50%;
		color: var(--text-success);
	}

	.done .mark {
		border-color: var(--text-success);
		background: var(--color-success-soft);
	}

	p {
		margin: 0;
	}

	.label {
		overflow-wrap: anywhere;
		color: var(--color-text-primary);
	}

	.state,
	.note {
		font-size: var(--font-size-sm);
		color: var(--text-muted);
	}

	/* En pantallas estrechas la acción baja bajo el texto, alineada con él. */
	@media (max-width: 43.75rem) {
		li {
			grid-template-columns: auto minmax(0, 1fr);
		}

		.action {
			grid-column: 2;
			justify-self: start;
		}
	}
</style>
