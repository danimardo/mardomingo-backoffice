<script lang="ts">
	// Maqueta ilustrativa del panel de la cuenta (landing, W01). Es una imagen: HTML y CSS con datos de ejemplo, ocultos para
	// las tecnologías de apoyo salvo la etiqueta que avisa de que son de ejemplo. No consulta nada ni muestra datos reales.
	import * as m from '$lib/paraglide/messages.js';

	const rows = [
		{ label: m.landing_mockup_row_1, size: 'w1' },
		{ label: m.landing_mockup_row_2, size: 'w2' },
		{ label: m.landing_mockup_row_3, size: 'w3' }
	];
</script>

<div class="frame" role="img" aria-label={m.landing_mockup_label()}>
	<div class="bar" aria-hidden="true">
		<span class="dots"><i></i><i></i><i></i></span>
		<span class="title">{m.landing_mockup_title()}</span>
		<span class="tag">{m.landing_mockup_example()}</span>
	</div>
	<div class="body" aria-hidden="true">
		<div class="balance">
			<span class="label">{m.landing_mockup_balance()}</span>
			<span class="value">{m.landing_mockup_balance_value()}</span>
		</div>
		<div class="usage">
			<span class="label">{m.landing_mockup_usage()}</span>
			{#each rows as row (row.size)}
				<div class="row">
					<span>{row.label()}</span>
					<span class="track"><span class="fill {row.size}"></span></span>
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	/* Superficie opaca dentro del cristal de la portada. */
	.frame {
		box-sizing: border-box;
		width: min(100%, 40rem);
		margin: 0 auto;
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--surface-raised);
		text-align: left;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-5);
		border-bottom: 1px solid var(--border-subtle);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.dots {
		display: inline-flex;
		gap: var(--space-2);
	}

	.dots i {
		width: 0.625rem;
		height: 0.625rem;
		border-radius: 50%;
		background: var(--border-subtle);
	}

	.title {
		white-space: nowrap;
		font-weight: var(--font-weight-control);
		color: var(--color-text-primary);
	}

	.tag {
		padding: 0 var(--space-3);
		border-radius: 999px;
		background: var(--hover-tint);
		font-size: var(--font-size-xs);
		white-space: nowrap;
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: var(--space-8);
		padding: var(--space-6);
	}

	.label {
		display: block;
		margin-bottom: var(--space-2);
		font-size: var(--font-size-sm);
		color: var(--color-text-secondary);
	}

	.value {
		font-size: var(--font-size-4xl);
		font-weight: var(--font-weight-title);
		letter-spacing: -0.03em;
		color: var(--color-text-primary);
	}

	/* Una sola rejilla para que las barras queden alineadas y la columna de nombres crezca con el idioma (spec 007). */
	.usage {
		display: grid;
		grid-template-columns: fit-content(70%) minmax(2rem, 1fr);
		align-content: start;
		column-gap: var(--space-3);
	}

	.usage > .label {
		grid-column: 1 / -1;
	}

	.row {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		margin-top: var(--space-3);
		overflow-wrap: anywhere;
		font-size: var(--font-size-sm);
		color: var(--color-text-primary);
	}

	.track {
		height: 0.5rem;
		border-radius: 999px;
		background: var(--hover-tint);
	}

	.fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--surface-button-primary);
	}

	.w1 {
		width: 72%;
	}

	.w2 {
		width: 48%;
	}

	.w3 {
		width: 30%;
	}

	@media (forced-colors: active) {
		.track {
			border: 1px solid CanvasText;
		}

		.fill {
			forced-color-adjust: none;
			background: CanvasText;
		}
	}

	@media (max-width: 40rem) {
		.body {
			grid-template-columns: 1fr;
			gap: var(--space-4);
		}
	}
</style>
