<script lang="ts">
	// Petición de autorización no válida (spec 003; OA-FR-01 a OA-FR-04). Un mensaje único: no dice qué parámetro falló.
	import AuthCard from '$lib/components/layout/AuthCard.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import * as m from '$lib/paraglide/messages.js';
</script>

<svelte:head>
	<title>{m.oauth_rejected_title()}</title>
</svelte:head>

<AuthCard title={m.oauth_rejected_title()}>
	<Notice tone="danger"><p>{m.oauth_rejected_text()}</p></Notice>
</AuthCard>
