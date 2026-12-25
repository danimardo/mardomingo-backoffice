<script lang="ts">
	// Selector de idioma (ID-FR-004; contracts/locale.md). Un `<details>` con un formulario nativo a `/preferencias?/idioma`:
	// dos acciones (abrir y elegir) y sin JavaScript. Sin `use:enhance` a propósito: cambiar de idioma recarga la página
	// entera, y por eso se avisa de que los formularios se vacían (D-10). Cada nombre va en su lengua y la declara.
	// Teclado: `<summary>` y botones nativos; la opción actual lleva `aria-current`. Temas: tokens en claro y oscuro.
	import * as m from '$lib/paraglide/messages.js';

	/** Un idioma que se puede elegir: su código y su nombre en su propia lengua (lo compone quien pinta el marco). */
	interface Language {
		readonly code: string;
		readonly name: string;
	}

	interface Props {
		current: string;
		languages: readonly Language[];
		redirectTo: string;
	}

	let { current, languages, redirectTo }: Props = $props();

	const chosen = $derived(languages.find((language) => language.code === current));
</script>

<details class="language">
	<summary>
		<span class="sr-only">{m.language_menu_label()}: </span>
		<span lang={chosen?.code}>{chosen?.name}</span>
	</summary>
	<form method="POST" action="/preferencias?/idioma">
		<input type="hidden" name="redirectTo" value={redirectTo} />
		<ul>
			{#each languages as language (language.code)}
				<li>
					<button
						type="submit"
						name="locale"
						value={language.code}
						lang={language.code}
						aria-current={language.code === current ? 'true' : undefined}
					>
						{language.name}
					</button>
				</li>
			{/each}
		</ul>
		<p>{m.language_menu_notice()}</p>
	</form>
</details>

<style>
	.language {
		position: relative;
	}

	summary {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		box-sizing: border-box;
		min-height: 44px;
		padding: 0 var(--space-4);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-xl);
		background: var(--surface-solid-card);
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary::after {
		content: '';
		inline-size: 0.4em;
		block-size: 0.4em;
		border-block-start: 2px solid currentcolor;
		border-inline-start: 2px solid currentcolor;
		transform: translateY(0.15em) rotate(45deg);
	}

	/* Cerrado, la lista no existe: `<details>` la deja con caja (`content-visibility`) y se mediría como visible. */
	.language:not([open]) form {
		display: none;
	}

	/* El pie está al final de la página: la lista se abre hacia arriba. */
	form {
		position: absolute;
		inset-block-end: calc(100% + var(--space-2));
		inset-inline-start: 0;
		z-index: 10;
		box-sizing: border-box;
		width: 16rem;
		max-width: calc(100vw - var(--space-12));
		padding: var(--space-2);
		background: var(--surface-solid-chrome);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-card-default);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	button {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 44px;
		padding: 0 var(--space-3);
		border: 1px solid transparent;
		border-radius: var(--radius-lg);
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		font-size: var(--font-size-sm);
		cursor: pointer;
	}

	button:hover {
		background: var(--hover-tint);
	}

	button[aria-current='true'] {
		background: var(--surface-button-primary);
		color: var(--color-on-primary);
	}

	summary:focus-visible,
	button:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	p {
		margin: var(--space-2) 0 0;
		padding: 0 var(--space-3) var(--space-1);
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
	}

	@media (forced-colors: active) {
		button[aria-current='true'] {
			border: 2px solid Highlight;
		}
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
