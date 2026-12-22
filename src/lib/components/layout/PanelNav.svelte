<script lang="ts">
	// Navegación del panel (T259; 16.5). El enlace de la página actual lleva `aria-current="page"` y se anuncia como texto.
	import { page } from '$app/state';

	interface Link {
		readonly href: string;
		readonly label: string;
	}

	let { links, label }: { links: readonly Link[]; label: string } = $props();
</script>

<nav aria-label={label}>
	<ul class="panel-nav">
		{#each links as link (link.href)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- los enlaces llegan ya resueltos desde el layout, como Button -->
				<a href={link.href} aria-current={page.url.pathname === link.href ? 'page' : undefined}
					>{link.label}</a
				>
			</li>
		{/each}
	</ul>
</nav>

<style>
	/* Barra de pestañas de cristal (RD-FR-14; el cristal de cabecera y menús es uno de los usos permitidos). La pestaña
	   actual se eleva con superficie opaca y se anuncia con `aria-current`. */
	.panel-nav {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		list-style: none;
		margin: 0 0 var(--space-5);
		padding: var(--space-1);
		border: 1px solid var(--pill-border);
		border-radius: var(--radius-xl);
		background: var(--pill-bg);
		backdrop-filter: blur(var(--blur-card));
		-webkit-backdrop-filter: blur(var(--blur-card));
	}

	.panel-nav a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-lg);
		color: var(--color-text-secondary);
		text-decoration: none;
	}

	.panel-nav a:hover {
		color: var(--color-text-primary);
	}

	.panel-nav a[aria-current='page'] {
		font-weight: var(--font-weight-control);
		color: var(--color-text-primary);
		background: var(--surface-raised);
		box-shadow: var(--shadow-card-default);
		border: 1px solid var(--border-accent-strong);
	}

	.panel-nav a:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	/* Sin soporte de `backdrop-filter` o con `prefers-reduced-transparency`, la barra es opaca. */
	@supports not (backdrop-filter: blur(1px)) {
		.panel-nav {
			background: var(--surface-solid-pill);
		}
	}

	@media (prefers-reduced-transparency: reduce) {
		.panel-nav {
			background: var(--surface-solid-pill);
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
		}
	}

	@media (forced-colors: active) {
		.panel-nav a[aria-current='page'] {
			border: 2px solid Highlight;
		}
	}
</style>
