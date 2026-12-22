<script lang="ts">
	// Bloque principal de la portada (W01; T348; rediseño 004, RD-FR-22). Es el único cristal de la portada: título,
	// entradilla, acciones y, debajo, la maqueta del panel sobre superficie opaca (nunca cristal dentro de cristal). Con
	// transparencia reducida o sin `backdrop-filter` es opaco.
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** Frase destacada antes de la entradilla. */
		eyebrow?: string;
		lead: string;
		note?: string;
		actions: Snippet;
		children?: Snippet;
	}

	let { title, eyebrow = '', lead, note = '', actions, children }: Props = $props();
</script>

<section class="hero" data-surface="glass" aria-labelledby="hero-titulo">
	<h1 id="hero-titulo">{title}</h1>
	<p class="lead">
		{#if eyebrow !== ''}<strong>{eyebrow}.</strong>{/if}
		{lead}
	</p>
	<div class="actions">{@render actions()}</div>
	{#if note !== ''}<p class="note">{note}</p>{/if}
	{#if children !== undefined}<div class="extra">{@render children()}</div>{/if}
</section>

<style>
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: var(--space-4);
		padding: var(--space-16) var(--space-6) var(--space-10);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius-2xl);
		background: var(--pill-bg);
		backdrop-filter: blur(var(--blur-hero)) saturate(var(--material-saturate));
		-webkit-backdrop-filter: blur(var(--blur-hero)) saturate(var(--material-saturate));
		box-shadow: var(--shadow-raised);
		text-align: center;
	}

	h1 {
		margin: 0;
		/* Mínimo que cabe a 320 px sin partir «Mardomingo». */
		font-size: clamp(2rem, 10vw, 3.5rem);
		font-weight: var(--font-weight-title);
		line-height: 1.08;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.lead {
		margin: 0;
		max-width: 30rem;
		font-size: var(--font-size-lg);
		color: var(--color-text-secondary);
		text-wrap: balance;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-3);
		margin-block-start: var(--space-2);
	}

	.note {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.extra {
		justify-self: stretch;
		margin-block-start: var(--space-5);
	}

	@media (max-width: 43.75rem) {
		.hero {
			padding: var(--space-10) var(--space-4) var(--space-6);
		}
	}

	@supports not (backdrop-filter: blur(1px)) {
		.hero {
			background: var(--surface-solid-card);
		}
	}

	@media (prefers-reduced-transparency: reduce) {
		.hero {
			background: var(--surface-solid-card);
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
		}
	}
</style>
