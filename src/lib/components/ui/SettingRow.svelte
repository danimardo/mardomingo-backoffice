<script lang="ts">
	// Parámetro plegable de administración (RD-FR-16, D4): sobre `<details>` nativo, así se abre y cierra sin JavaScript y con
	// el teclado. El resumen dice el nombre, el valor vigente y «Cambiar»; `open` la deja abierta tras una acción fallida.
	import type { Snippet } from 'svelte';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		name: string;
		value: string;
		open?: boolean;
		children: Snippet;
	}

	let { name, value, open = false, children }: Props = $props();
</script>

<details class="setting" {open}>
	<summary>
		<span class="name">{name}</span>
		<span class="value">{value}</span>
		<span class="change">{m.setting_row_change()}</span>
	</summary>
	<div class="body">{@render children()}</div>
</details>

<style>
	.setting {
		border-top: 1px solid var(--border-subtle);
		font-family: var(--font-ui);
	}

	summary {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: var(--space-4);
		min-height: 44px;
		padding-block: var(--space-2);
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	.name {
		font-family: var(--font-mono);
		font-size: var(--font-size-sm);
		overflow-wrap: anywhere;
	}

	.value {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		font-weight: var(--font-weight-control);
	}

	.change {
		color: var(--text-interactive);
		text-decoration: underline;
	}

	.body {
		display: grid;
		gap: var(--space-4);
		padding-block: var(--space-2) var(--space-5);
	}

	@media (max-width: 43.75rem) {
		summary {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: var(--space-1) var(--space-3);
		}

		.name {
			grid-column: 1 / -1;
		}
	}
</style>
