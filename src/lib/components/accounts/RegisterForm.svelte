<script lang="ts">
	import * as accountHelp from '$lib/help/accounts';
	// Formulario de registro (W08; BE-FR-01; UX-01, UX-02). Envía a `?/registrar` por POST. El captcha de Turnstile va
	// dentro del formulario, para que su respuesta viaje con los demás campos; el script lo carga este componente al montar.
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { onMount } from 'svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import ErrorSummary from '$lib/components/ui/ErrorSummary.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import PasswordField from '$lib/components/ui/PasswordField.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { REGISTER_CAPTCHA_ACTION } from '$lib/shared/captcha';
	import { singleSubmit } from './submit';

	interface Props {
		/** Errores por campo, del resultado de la acción. */
		errors: Readonly<Record<string, string>>;
		/** Texto del error de negocio, o vacío. */
		formError: string;
		/** Slug de la app de origen (`?app=`), o `null`. Viaja como campo oculto. */
		originSlug: string | null;
		/** Versiones vigentes de los documentos legales, por tipo (`terms`, `privacy`, `aup`). */
		legal: readonly { readonly kind: string; readonly version: string; readonly url: string }[];
		minAge: number;
		passwordRule: { readonly min: number; readonly max: number };
		/** Clave pública de Turnstile; vacía cuando el captcha no se carga (pruebas). */
		turnstileSiteKey: string;
		/** Valores no secretos del intento anterior (email y casillas), para repintarlos tras un fallo, también sin JavaScript. */
		values?: Readonly<Record<string, string | boolean>>;
	}

	let {
		errors,
		formError,
		originSlug,
		legal,
		minAge,
		passwordRule,
		turnstileSiteKey,
		values = {}
	}: Props = $props();

	let busy = $state(false);
	const baseSubmit = singleSubmit((value) => {
		busy = value;
	});

	// Turnstile se carga al montar, nunca desde `<svelte:head>`: el script pinta el widget en cuanto carga y, si lo hace
	// antes de que Svelte hidrate el formulario, la hidratación descarta el widget y el envío llega sin token.
	let captchaBox: HTMLDivElement | undefined = $state();
	const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
	interface TurnstileApi {
		render(container: HTMLElement, options: { sitekey: string; action: string }): string;
		reset(container: HTMLElement): void;
	}
	const isTurnstileApi = (value: unknown): value is TurnstileApi =>
		typeof value === 'object' &&
		value !== null &&
		'render' in value &&
		typeof value.render === 'function' &&
		'reset' in value &&
		typeof value.reset === 'function';
	const turnstileApi = (): TurnstileApi | undefined => {
		const candidate: unknown = Reflect.get(window, 'turnstile');
		return isTurnstileApi(candidate) ? candidate : undefined;
	};

	onMount(() => {
		if (turnstileSiteKey === '' || captchaBox === undefined) return;
		const api = turnstileApi();
		if (api !== undefined) {
			// Navegación en cliente: el script ya está cargado y no volverá a recorrer la página.
			api.render(captchaBox, { sitekey: turnstileSiteKey, action: REGISTER_CAPTCHA_ACTION });
			return;
		}
		if (document.querySelector(`script[src="${TURNSTILE_SRC}"]`) !== null) return;
		const script = document.createElement('script');
		script.src = TURNSTILE_SRC;
		script.async = true;
		script.defer = true;
		document.head.append(script);
	});

	// Un token de Turnstile solo vale una vez: tras un envío fallido se pide uno nuevo.
	const submit: SubmitFunction = (input) => {
		const next = baseSubmit(input);
		return async (options) => {
			if (typeof next === 'function') await next(options);
			if (options.result.type === 'failure' && captchaBox !== undefined) {
				turnstileApi()?.reset(captchaBox);
			}
		};
	};

	const versionOf = (kind: string): string =>
		legal.find((item) => item.kind === kind)?.version ?? '';
	const LABELS: Readonly<Record<string, () => string>> = {
		terms: m.legal_terms_title,
		privacy: m.legal_privacy_title,
		aup: m.legal_aup_title
	};
</script>

<ErrorSummary {errors} {formError} />

<form method="POST" action="?/registrar" use:enhance={submit} novalidate>
	{#if originSlug !== null}
		<input type="hidden" name="app" value={originSlug} />
	{/if}
	<input type="hidden" name="versionTerms" value={versionOf('terms')} />
	<input type="hidden" name="versionPrivacy" value={versionOf('privacy')} />
	<input type="hidden" name="versionAup" value={versionOf('aup')} />

	<TextField
		id="email"
		help={accountHelp.emailHelp()}
		name="email"
		type="email"
		label={m.accounts_email_label()}
		autocomplete="email"
		value={typeof values.email === 'string' ? values.email : ''}
		required
		error={errors.email ?? ''}
	/>

	<PasswordField
		id="password"
		help={accountHelp.passwordNewHelp()}
		name="password"
		label={m.accounts_password_label()}
		autocomplete="new-password"
		hint={m.accounts_password_rule({
			min: String(passwordRule.min),
			max: String(passwordRule.max)
		})}
		error={errors.password ?? ''}
	/>

	<PasswordField
		id="passwordConfirm"
		help={accountHelp.passwordConfirmHelp()}
		name="passwordConfirm"
		label={m.accounts_password_confirm_label()}
		autocomplete="new-password"
		error={errors.passwordConfirm ?? ''}
	/>

	<fieldset>
		<legend>{m.accounts_legal_legend()}</legend>
		<Checkbox
			id="acceptTerms"
			helpSubject={m.legal_terms_title()}
			help={accountHelp.termsHelp()}
			name="acceptTerms"
			checked={values.acceptTerms === true}
			error={errors.acceptTerms ?? ''}
		>
			{m.accounts_accept_terms({ version: versionOf('terms') })}
		</Checkbox>
		<Checkbox
			id="acceptPrivacy"
			helpSubject={m.legal_privacy_title()}
			help={accountHelp.privacyHelp()}
			name="acceptPrivacy"
			checked={values.acceptPrivacy === true}
			error={errors.acceptPrivacy ?? ''}
		>
			{m.accounts_accept_privacy({ version: versionOf('privacy') })}
		</Checkbox>
		<Checkbox
			id="acceptAup"
			helpSubject={m.legal_aup_title()}
			help={accountHelp.aupHelp()}
			name="acceptAup"
			checked={values.acceptAup === true}
			error={errors.acceptAup ?? ''}
		>
			{m.accounts_accept_aup({ version: versionOf('aup') })}
		</Checkbox>
		<Checkbox
			id="ageDeclaration"
			helpSubject={m.help_subject_age()}
			help={accountHelp.ageHelp()}
			name="ageDeclaration"
			checked={values.ageDeclaration === true}
			error={errors.ageDeclaration ?? ''}
		>
			{m.accounts_age_declaration({ age: String(minAge) })}
		</Checkbox>
		<!-- Enlaces a los textos que se aceptan (BE-FR-70 CA2). Pestaña nueva: así no se pierde lo escrito, ni sin JavaScript. -->
		<p>{m.legal_register_read()}</p>
		<ul>
			{#each legal as item (item.kind)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta llega ya resuelta desde el servidor -->
					<a href={item.url} target="_blank" rel="noopener"
						>{m.legal_register_new_tab({ label: LABELS[item.kind]?.() ?? item.kind })}</a
					>
				</li>
			{/each}
		</ul>
	</fieldset>

	<noscript>
		<Notice tone="warning">
			<p>{m.accounts_captcha_noscript()}</p>
		</Notice>
	</noscript>
	{#if turnstileSiteKey !== ''}
		<div
			bind:this={captchaBox}
			class="cf-turnstile"
			data-sitekey={turnstileSiteKey}
			data-action={REGISTER_CAPTCHA_ACTION}
		></div>
	{/if}

	<Button type="submit" variant="primary" block {busy}>
		{busy ? m.accounts_submit_busy() : m.accounts_register_submit()}
	</Button>
</form>
