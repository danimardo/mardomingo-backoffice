<script lang="ts">
	// W17 · `/cuenta-borrada`: confirmación estática del borrado de la cuenta (T285; BE-FR-07; UX-07). Es pública porque la sesión
	// ya no existe.
	import { resolve } from '$app/paths';
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import { publicLangOf } from '$lib/shared/locale';
	const lang = publicLangOf(getLocale());
</script>

<svelte:head>
	<title>{m.privacy_deleted_title()}</title>
</svelte:head>

<AuthCard title={m.privacy_deleted_title()}>
	<div class="body">
		<Notice tone="success"><p>{m.privacy_deleted_body()}</p></Notice>
		<Button
			href={resolve('/(web)/(public)/[[lang=publicLocale]]', { lang })}
			variant="primary"
			block>{m.privacy_deleted_home()}</Button
		>
	</div>
</AuthCard>

<style>
	.body {
		display: grid;
		gap: var(--space-4);
	}
</style>
