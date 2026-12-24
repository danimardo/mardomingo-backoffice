<!-- @promovido-de navigation/Accordion.svelte -->
<script lang="ts">
	// Preguntas frecuentes (rediseño 004): acordeón nativo con `<details name>`, que abre una sola a la vez y lo maneja el
	// navegador con el teclado, sin JavaScript (el del catálogo lo exige, así que no se copia su código). Respuestas en
	// texto plano.
	import Icon from './Icon.svelte';

	interface Item {
		readonly question: string;
		readonly answer: string;
	}

	interface Props {
		title: string;
		items: readonly Item[];
		/** Título de sección, al tamaño de los demás de la página, en lugar del de portada. */
		compact?: boolean;
	}

	let { title, items, compact = false }: Props = $props();
</script>

<section class="faq" aria-labelledby="faq-titulo">
	<h2 id="faq-titulo" class:compact>{title}</h2>
	<div class="list">
		{#each items as item (item.question)}
			<details name="faq">
				<summary>
					<span>{item.question}</span>
					<Icon name="chevron-down" size={18} />
				</summary>
				<p>{item.answer}</p>
			</details>
		{/each}
	</div>
</section>

<style>
	.faq {
		text-align: center;
	}

	h2 {
		margin: 0 0 var(--space-6);
		font-size: var(--font-size-3xl);
		font-weight: var(--font-weight-title);
		letter-spacing: -0.025em;
		line-height: 1.15;
	}

	h2.compact {
		margin-block-end: var(--space-5);
		font-size: var(--font-size-xl);
		letter-spacing: normal;
		line-height: 1.25;
	}

	.list {
		max-width: 44rem;
		margin: 0 auto;
		text-align: left;
	}

	details {
		border-top: 1px solid var(--border-default);
	}

	details:last-child {
		border-bottom: 1px solid var(--border-default);
	}

	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: 44px;
		padding: var(--space-4) var(--space-1);
		font-weight: var(--font-weight-control);
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary :global(svg) {
		flex: none;
		color: var(--color-text-muted);
	}

	details[open] summary :global(svg) {
		transform: rotate(180deg);
	}

	summary:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: -2px;
	}

	p {
		margin: 0;
		padding: 0 var(--space-1) var(--space-4);
		color: var(--color-text-secondary);
	}
</style>
