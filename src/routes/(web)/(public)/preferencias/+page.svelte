<script lang="ts">
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import ThemeToggle from '$lib/components/layout/ThemeToggle.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{m.appearance_title()}</title>
</svelte:head>

<div class="preferences">
	<Card>
		<PageHeader title={m.appearance_title()} description={m.appearance_intro()} />
		<ThemeToggle current={data.appearance.theme} redirectTo={data.redirectTo} variant="cards" />
	</Card>
</div>

<style>
	.preferences {
		width: min(100%, 40rem);
		margin: 0 auto;
	}

	.preferences :global(.page-header) {
		margin: 0;
	}
</style>
