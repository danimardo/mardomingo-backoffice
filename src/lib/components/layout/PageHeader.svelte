<script lang="ts">
	// Cabecera de página (RD-FR-12): título `h1` único, descripción opcional y acciones a la derecha, que envuelven en
	// móvil. Es solo estructura: el título, la descripción y las acciones los pone la pantalla (Paraglide).
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		actions?: Snippet | undefined;
		/** Idioma del título y la descripción cuando no es el de la página (ID-FR-005). */
		titleLang?: string | undefined;
		descriptionLang?: string | undefined;
	}

	let { title, description = '', actions, titleLang, descriptionLang }: Props = $props();
</script>

<header class="page-header">
	<div class="text">
		<h1 lang={titleLang}>{title}</h1>
		{#if description !== ''}<p lang={descriptionLang}>{description}</p>{/if}
	</div>
	{#if actions !== undefined}
		<div class="actions">{@render actions()}</div>
	{/if}
</header>

<style>
	.page-header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3) var(--space-4);
		margin-block-end: var(--space-5);
	}

	.text {
		flex: 1 1 18rem;
		min-width: 0;
		/* Un correo largo en la descripción parte de línea a 320 px. */
		overflow-wrap: anywhere;
	}

	h1 {
		margin: 0;
		font-family: var(--font-ui);
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-title);
		color: var(--color-text-primary);
	}

	p {
		margin: var(--space-1) 0 0;
		color: var(--color-text-secondary);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}
</style>
