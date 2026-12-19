<script lang="ts">
	// Tarjeta de las páginas de cuenta (entrar, registrarse, recuperar, verificar, confirmar y salir; T461, DS-11). Es una
	// superficie **opaca** (16.3: bajo formularios no va cristal), centrada y de ancho de lectura, con el título como `h1`
	// de la página. Ordena sus formularios con espacio entre campos y las listas de enlaces sin viñetas. Solo tokens.
	import type { Snippet } from 'svelte';

	interface Props {
		/** Título de la página: se pinta como `h1` (igual que el `<title>`, 16.5). */
		title: string;
		children: Snippet;
	}

	let { title, children }: Props = $props();
</script>

<section class="card" data-surface="solid">
	<h1>{title}</h1>
	{@render children()}
</section>

<style>
	.card {
		width: min(100%, 30rem);
		margin: 0 auto;
		padding: var(--space-8);
		background: var(--surface-solid-card);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card-default);
	}

	.card :global(h1) {
		margin-block: 0 var(--space-4);
	}

	.card :global(form) {
		display: grid;
		gap: var(--space-4);
		margin-block: var(--space-4);
	}

	.card :global(ul) {
		display: grid;
		gap: var(--space-2);
		margin: var(--space-4) 0 0;
		padding: 0;
		list-style: none;
	}

	@media (max-width: 40rem) {
		.card {
			padding: var(--space-5);
		}
	}
</style>
