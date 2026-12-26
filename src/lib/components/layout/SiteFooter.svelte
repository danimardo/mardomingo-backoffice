<script lang="ts">
	// Estados: el selector de tema (`ThemeToggle`) muestra la elección actual. Teclado: es un formulario. Temas: colores de tokens.
	// Pie mínimo: una fila con los enlaces legales, el soporte y el selector de tema, que vuelve a la página actual tras
	// enviarse. Los documentos legales están siempre a un enlace (BE-FR-60, BE-FR-70 CA2).
	import { resolve } from '$app/paths';
	import * as m from '$lib/paraglide/messages.js';
	import type { RouteParams } from '$app/types';
	import LanguageMenu from './LanguageMenu.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import type { Theme } from '$lib/appearance/preferences';

	/** Parámetro de idioma de los enlaces a páginas públicas; en español no lleva. */
	type PublicLang = RouteParams<'/(web)/(public)/[[lang=publicLocale]]'>['lang'];

	interface Props {
		lang?: PublicLang;
		redirectTo: string;
		theme: Theme;
		supportEmail?: string | null;
		/** Idioma de la pantalla y los que se pueden elegir (ninguno en administración). */
		locale?: string;
		languages?: readonly { readonly code: string; readonly name: string }[];
	}

	let {
		lang,
		redirectTo,
		theme,
		supportEmail = null,
		locale = 'es',
		languages = []
	}: Props = $props();
</script>

<footer class="footer" data-surface="glass">
	<div class="info">
		<nav aria-label={m.layout_footer_nav_label()}>
			<ul>
				<li>
					<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/terminos', { lang })}
						>{m.layout_footer_terms()}</a
					>
				</li>
				<li>
					<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/privacidad', { lang })}
						>{m.layout_footer_privacy()}</a
					>
				</li>
				<li>
					<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/cookies', { lang })}
						>{m.layout_footer_cookies()}</a
					>
				</li>
				<li>
					<a href={resolve('/(web)/(public)/[[lang=publicLocale]]/uso-aceptable', { lang })}
						>{m.layout_footer_aup()}</a
					>
				</li>
			</ul>
		</nav>
		{#if supportEmail !== null && supportEmail !== ''}
			<p>{m.layout_footer_support({ email: supportEmail })}</p>
		{/if}
	</div>
	<div class="controls">
		{#if languages.length > 1}
			<LanguageMenu current={locale} {languages} {redirectTo} />
		{/if}
		<ThemeToggle current={theme} {redirectTo} />
	</div>
</footer>

<style>
	.footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4) var(--space-8);
		box-sizing: border-box;
		width: min(100%, 68rem);
		margin: auto auto var(--space-6);
		padding: var(--space-6);
		color: var(--color-text-muted);
		font-size: var(--font-size-sm);
		background: var(--sidebar-bg);
		border: 1px solid var(--sidebar-border);
		border-radius: var(--radius-xl);
		backdrop-filter: blur(var(--blur-sidebar)) saturate(var(--material-saturate));
		-webkit-backdrop-filter: blur(var(--blur-sidebar)) saturate(var(--material-saturate));
	}

	@supports not (backdrop-filter: blur(1px)) {
		.footer {
			background: var(--surface-solid-chrome);
		}
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-3);
	}

	.footer p {
		margin: 0;
	}

	.info {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-6);
	}

	.info ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--space-4);
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.info a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: inherit;
		text-decoration: none;
	}

	.info a:hover {
		color: var(--color-text-primary);
		text-decoration: underline;
	}

	.info a:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}
</style>
