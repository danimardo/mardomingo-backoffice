<script lang="ts">
	// Aviso con texto visible (§16.10: nunca solo color). `role="alert"` para errores, `status` para lo demás.
	import type { Snippet } from 'svelte';

	type Tone = 'info' | 'success' | 'warning' | 'danger';

	interface Props {
		tone?: Tone;
		children: Snippet;
	}

	let { tone = 'info', children }: Props = $props();
	const role = $derived(tone === 'danger' ? 'alert' : 'status');
</script>

<div class="notice notice-{tone}" {role}>
	<span class="dot" aria-hidden="true"></span>
	<div class="body">{@render children()}</div>
</div>

<style>
	/* Punto de color + texto (RD-FR-09): el tono nunca va solo en el color, el texto del aviso lo dice (§16.10). */
	.notice {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		padding: var(--space-3) var(--space-4);
		color: var(--color-text-primary);
		font-size: var(--font-size-md);
	}

	.body {
		min-width: 0;
	}

	.body :global(p) {
		margin: 0;
	}

	.dot {
		flex: none;
		inline-size: 10px;
		block-size: 10px;
		border-radius: 50%;
		margin-block-start: 0.5rem;
		background: var(--interactive-primary);
	}

	.notice-success .dot {
		background: var(--text-success);
	}

	.notice-warning .dot {
		background: var(--text-warning);
	}

	.notice-danger .dot {
		background: var(--text-danger);
	}
	.notice-info {
		background: var(--surface-selected);
		border-color: var(--border-default);
	}
	.notice-success {
		background: var(--color-success-soft);
	}
	.notice-warning {
		background: var(--color-warning-soft);
		border-color: var(--border-warning);
	}
	.notice-danger {
		background: var(--color-danger-soft);
		border-color: var(--color-danger);
	}

	@media (forced-colors: active) {
		.notice {
			border-color: CanvasText;
		}

		.dot {
			forced-color-adjust: none;
			background: CanvasText;
		}
	}
</style>
