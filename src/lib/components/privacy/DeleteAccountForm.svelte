<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	import * as actionHelp from '$lib/help/account-actions';
	// Formulario de borrado de cuenta (W29; BE-FR-07; UX-07). Dice con claridad qué se pierde (saldo en créditos y en euros, sin
	// reembolso), a qué afecta (todas las apps) y pide la contraseña y una casilla nunca premarcada. El foco inicial no está en
	// «Borrar mi cuenta»: solo lo toma el resumen de errores, si lo hay. No pide nada más que lo que pide BE-FR-07.
	import { enhance } from '$app/forms';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import ErrorSummary from '$lib/components/ui/ErrorSummary.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import PasswordField from '$lib/components/ui/PasswordField.svelte';
	import { singleSubmit } from '$lib/components/accounts/submit';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import { creditsPluralCount } from '$lib/format/credits';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		/** Saldo que se pierde, en micro-créditos (bolsas con saldo; la deuda no cuenta). */
		lossMicro: number;
		/** Su equivalencia en céntimos de euro, o nulo si no hay paquetes a la venta. */
		lossEurCents: number | null;
		/** Nombres de las apps que la cuenta ha usado. */
		apps: readonly string[];
		/** Errores por campo, del resultado de la acción. */
		errors: Readonly<Record<string, string>>;
		/** Texto del error de negocio, o vacío. */
		formError: string;
		/** Ruta del perfil, ya resuelta, para el enlace de volver. */
		profileHref: string;
		/** Etiqueta BCP 47 con la que se formatean las cifras. */
		formatTag: string;
	}

	let { lossMicro, lossEurCents, apps, errors, formError, profileHref, formatTag }: Props =
		$props();

	let busy = $state(false);
	const submit = singleSubmit((value) => {
		busy = value;
	});
</script>

<ErrorSummary {errors} {formError} />

<div class="zones">
	<div class="main">
		<Card
			tone="danger"
			help={cardHelp.deleteFormCardHelp()}
			helpId="borrar-formulario"
			helpSubject={m.privacy_delete_submit()}
		>
			<Notice tone="warning">
				<p>{m.privacy_delete_all_apps()}</p>
				<p>
					{#if lossMicro > 0}
						{m.privacy_delete_loss({
							count: creditsPluralCount(lossMicro),
							credits: formatCredits(lossMicro, formatTag),
							eur: lossEurCents === null ? '—' : formatEuros(lossEurCents, formatTag)
						})}
					{:else}
						{m.privacy_delete_no_loss()}
					{/if}
				</p>
			</Notice>

			<form method="POST" action="?/borrarCuenta" use:enhance={submit}>
				<FormGrid>
					<div data-span="6">
						<PasswordField
							id="password"
							help={actionHelp.deletePasswordHelp()}
							name="password"
							label={m.privacy_delete_password()}
							autocomplete="current-password"
							error={errors.password ?? ''}
						/>
					</div>
					<div>
						<Checkbox
							id="confirmLoss"
							helpSubject={m.help_subject_delete()}
							help={actionHelp.deleteConfirmHelp()}
							name="confirmLoss"
							error={errors.confirmLoss ?? ''}
						>
							{m.privacy_delete_confirm()}
						</Checkbox>
					</div>
					<div class="buttons">
						<Button type="submit" variant="danger" {busy}>{m.privacy_delete_submit()}</Button>
						<Button href={profileHref} variant="ghost">{m.privacy_delete_cancel()}</Button>
					</div>
				</FormGrid>
			</form>
		</Card>
	</div>

	<div class="side">
		<Card
			id="borrar-apps"
			title={m.privacy_delete_apps_heading()}
			help={cardHelp.deleteAppsCardHelp()}
		>
			{#if apps.length > 0}
				<ul>
					{#each apps as name (name)}
						<li>{name}</li>
					{/each}
				</ul>
			{:else}
				<p>{m.privacy_delete_apps_none()}</p>
			{/if}
		</Card>
	</div>
</div>

<style>
	.zones {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-5);
		align-items: flex-start;
	}

	.main {
		/* Por debajo de 32 rem la columna lateral baja: la contraseña no queda estrujada. */
		flex: 2 1 32rem;
		min-width: 0;
	}

	.side {
		flex: 1 1 14rem;
		min-width: 0;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
	}
</style>
