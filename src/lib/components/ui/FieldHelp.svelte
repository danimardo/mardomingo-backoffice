<script lang="ts">
	// Ayuda «?» de un campo, tarjeta o cifra (spec 011, BE-FR-127; research R1). Botón y panel `popover="auto"` nativos: se abre y
	// se cierra (fuera, Escape o «Cerrar») sin JavaScript y solo hay una abierta. El botón va fuera de la etiqueta del campo y su
	// nombre accesible es texto oculto, no `aria-label`, para que buscar el campo por su etiqueta no lo encuentre. Objetivo de
	// 44 × 44 px; los márgenes negativos evitan que agrande la línea de la etiqueta. Temas: tokens; panel opaco (principio XIII).
	import * as m from '$lib/paraglide/messages.js';
	import type { HelpContent } from '$lib/shared/help';
	import Icon from './Icon.svelte';

	interface Props {
		/** Id del campo (único en la página); el panel es `${id}-help`. */
		id: string;
		/** Etiqueta visible de lo explicado. */
		subject: string;
		help: HelpContent;
		/** Solo otro botón que abre el panel ya pintado con el mismo `id` (no lo repite). */
		triggerOnly?: boolean;
	}

	let { id, subject, help, triggerOnly = false }: Props = $props();

	const parts = $derived(
		[
			{ label: m.help_purpose_label(), text: help.purpose },
			{ label: m.help_example_label(), text: help.example },
			{ label: m.help_effects_label(), text: help.effects },
			{ label: m.help_recommended_label(), text: help.recommended }
		].filter((part) => part.text !== undefined && part.text !== '')
	);
</script>

<span class="field-help">
	<button type="button" class="trigger" popovertarget="{id}-help">
		<span class="mark" aria-hidden="true">?</span>
		<span class="visually-hidden">{m.help_button({ subject })}</span>
	</button>
	{#if !triggerOnly}
		<span id="{id}-help" class="panel" popover="auto">
			<span class="head">
				<span class="title">{subject}</span>
				<button type="button" class="close" popovertarget="{id}-help" popovertargetaction="hide">
					<Icon name="close" size={20} />
					<span class="visually-hidden">{m.help_close()}</span>
				</button>
			</span>
			{#each parts as part (part.label)}
				<span class="part">
					<span class="term">{part.label}</span>
					<span class="text">{part.text}</span>
				</span>
			{/each}
		</span>
	{/if}
</span>

<style>
	/* Todo son `span`: el componente puede ir dentro de un encabezado, una celda o una línea de texto. */
	.field-help {
		display: inline-flex;
		flex: none;
		/* La caja ocupa 1,25 rem de alto aunque el botón mida 44 px; márgenes iguales arriba y abajo para que el círculo quede
		   centrado con el texto de su fila. */
		margin-block: -12px;
		margin-inline: -8px;
		vertical-align: middle;
		/* No hereda mayúsculas, peso ni alineación del encabezado donde esté. */
		font-weight: normal;
		text-transform: none;
		letter-spacing: normal;
		text-align: start;
		white-space: normal;
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.trigger {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		padding: 0;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--color-accent);
		cursor: pointer;
	}

	.mark {
		display: grid;
		place-items: center;
		inline-size: 1.25rem;
		block-size: 1.25rem;
		border: 1.5px solid currentcolor;
		border-radius: 50%;
		font-family: var(--font-ui);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-control);
		line-height: 1;
	}

	.trigger:hover .mark {
		background: var(--surface-secondary-hover);
	}

	.trigger:focus-visible,
	.close:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: -4px;
	}

	.panel {
		box-sizing: border-box;
		inline-size: min(var(--overlay-width-md), calc(100vw - var(--space-8)));
		max-block-size: min(32rem, calc(100dvh - var(--space-8)));
		margin: auto;
		padding: var(--space-4);
		overflow-y: auto;
		overscroll-behavior: contain;
		border: 1px solid var(--border-default);
		border-radius: var(--radius-lg);
		background: var(--surface-solid-overlay);
		color: var(--color-text-primary);
		box-shadow: var(--shadow-overlay);
		font-family: var(--font-ui);
		font-size: var(--font-size-md);
		line-height: 1.5;
		overflow-wrap: anywhere;
	}

	.panel:popover-open {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.panel::backdrop {
		background: var(--overlay-backdrop);
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.title {
		align-self: center;
		font-weight: var(--font-weight-control);
	}

	.close {
		position: relative;
		display: grid;
		flex: none;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		margin: calc(-1 * var(--space-3));
		margin-inline-start: 0;
		padding: 0;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		color: var(--color-text-secondary);
		cursor: pointer;
	}

	.part {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.term {
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-control);
		color: var(--color-text-muted);
	}

	.text {
		white-space: pre-line;
	}

	/* En pantallas estrechas, hoja inferior a todo el ancho. */
	@media (max-width: 43.75rem) {
		.panel {
			inline-size: 100%;
			max-inline-size: 100%;
			max-block-size: 70dvh;
			margin: auto 0 0;
			border-inline: 0;
			border-block-end: 0;
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		}
	}
</style>
