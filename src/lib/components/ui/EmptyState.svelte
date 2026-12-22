<!-- @promovido-de feedback/EmptyState.svelte -->
<script lang="ts">
	// Estados: «empty» (todavía no hay datos) y «no-match» (ningún resultado con el filtro). Teclado: sin controles; el anuncio
	// llega con `aria-live`. Temas: colores de tokens en claro y oscuro. Efectos reducidos: sin transiciones.
	// Estado vacío (DS-06; T255). Distingue «todavía no hay datos» de «ningún resultado con este filtro», y el segundo muestra el
	// filtro activo para que el usuario sepa por qué no ve nada.
	import type { Snippet } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';

	let {
		variant,
		filter = '',
		title,
		body,
		actions
	}: {
		variant: 'empty' | 'no-match';
		filter?: string;
		/** Texto propio de la pantalla; sustituye al genérico (título y explicación). */
		title?: string;
		body?: string;
		actions?: Snippet;
	} = $props();
</script>

<section class="empty" aria-live="polite">
	{#if title !== undefined}
		<h2>{title}</h2>
		{#if body !== undefined}<p>{body}</p>{/if}
	{:else if variant === 'no-match'}
		<h2>{m.empty_no_match_title()}</h2>
		<p>{m.empty_no_match_body({ filter })}</p>
	{:else}
		<h2>{m.empty_title()}</h2>
		<p>{m.empty_body()}</p>
	{/if}
	{#if actions !== undefined}
		<div class="actions">{@render actions()}</div>
	{/if}
</section>

<style>
	/* Compacto y centrado, con acción opcional (RD-FR-09). */
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-6) var(--space-4);
		text-align: center;
		color: var(--color-text-secondary);
	}

	.empty h2 {
		margin: 0;
		font-size: var(--font-size-lg);
		color: var(--color-text-primary);
	}

	.empty p {
		margin: 0;
		max-inline-size: 40ch;
	}

	.actions {
		margin-block-start: var(--space-2);
	}
</style>
