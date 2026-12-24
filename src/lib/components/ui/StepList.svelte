<script lang="ts">
	// Pasos numerados (RD-FR-12): una `ol` real; el número lo dibuja el contador CSS, así el lector de pantalla lo anuncia.
	interface Step {
		readonly title: string;
		readonly body?: string;
		/** Idioma del paso cuando no es el de la página (ID-FR-005). */
		readonly lang?: string | undefined;
	}

	let {
		steps,
		plain = false
	}: {
		steps: readonly Step[];
		/** Pasos de una sola frase: sin negrita. */
		plain?: boolean;
	} = $props();
</script>

<ol class="steps" class:plain>
	{#each steps as step, index (index)}
		<li lang={step.lang}>
			<strong>{step.title}</strong>
			{#if step.body !== undefined && step.body !== ''}<span>{step.body}</span>{/if}
		</li>
	{/each}
</ol>

<style>
	.steps {
		display: grid;
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		counter-reset: step;
		font-family: var(--font-ui);
	}

	li {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: var(--space-3);
		counter-increment: step;
	}

	li::before {
		content: counter(step);
		grid-row: span 2;
		display: grid;
		place-content: center;
		inline-size: 1.75rem;
		block-size: 1.75rem;
		border-radius: 50%;
		background: var(--surface-selected);
		border: 1px solid var(--interactive-primary);
		color: var(--text-interactive);
		font-weight: var(--font-weight-subtitle);
		font-variant-numeric: tabular-nums;
	}

	.plain strong {
		font-weight: var(--font-weight-body, normal);
	}

	span {
		color: var(--color-text-secondary);
	}
</style>
