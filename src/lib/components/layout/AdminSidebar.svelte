<script lang="ts">
	// Barra lateral de administración (RD-FR-15, D2): opaca, 14,5 rem, secciones agrupadas y `aria-current="page"` en la
	// actual. En móvil es una fila que se desplaza. Creada desde cero: el `Sidebar` del catálogo exige estado y contexto de
	// JavaScript para plegarse, y aquí todo son enlaces.
	import { page } from '$app/state';

	interface Group {
		readonly label: string;
		readonly links: readonly { readonly href: string; readonly label: string }[];
	}

	let { groups, label }: { groups: readonly Group[]; label: string } = $props();

	let nav: HTMLElement | undefined = $state();

	/** La sección actual lleva `page`; en una pantalla interior, su sección lleva `true` (UX-23). `/admin` solo cuenta exacta. */
	const currentOf = (href: string): 'page' | 'true' | undefined => {
		if (page.url.pathname === href) return 'page';
		const isRoot = href.split('/').filter(Boolean).length < 2;
		return !isRoot && page.url.pathname.startsWith(`${href}/`) ? 'true' : undefined;
	};

	// Mejora progresiva: en la fila desplazable de móvil, la sección actual queda a la vista (sin JavaScript se desplaza a mano).
	$effect(() => {
		// Leer la ruta hace que el efecto se repita al navegar.
		const inside = page.url.pathname.startsWith('/admin');
		const current = inside ? nav?.querySelector<HTMLElement>('a[aria-current]') : null;
		if (nav && current) {
			nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
		}
	});
</script>

<nav class="sidebar" aria-label={label} bind:this={nav}>
	{#each groups as group (group.label)}
		<div class="group">
			<p class="group-label" aria-hidden="true">{group.label}</p>
			<ul aria-label={group.label}>
				{#each group.links as link (link.href)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- los enlaces llegan ya resueltos desde el layout, como Button -->
						<a href={link.href} aria-current={currentOf(link.href)}>{link.label}</a>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
</nav>

<style>
	.sidebar {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-3);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		background: var(--surface-raised);
		font-family: var(--font-ui);
	}

	ul {
		display: grid;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.group-label {
		margin: 0 0 var(--space-1);
		padding-inline: var(--space-3);
		font-size: var(--font-size-xs);
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--text-muted);
	}

	a {
		display: flex;
		align-items: center;
		min-height: 44px;
		padding-inline: var(--space-3);
		border: 1px solid transparent;
		border-radius: var(--radius-md);
		color: var(--color-text-secondary);
		text-decoration: none;
	}

	a:hover {
		color: var(--color-text-primary);
	}

	a[aria-current] {
		font-weight: var(--font-weight-control);
		color: var(--color-text-primary);
		background: var(--surface-selected);
		border-color: var(--border-accent-strong);
	}

	a:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: -2px;
	}

	/* Móvil: una sola fila que se desplaza; las etiquetas de grupo quedan solo para los lectores de pantalla. */
	@media (max-width: 56rem) {
		.sidebar {
			flex-direction: row;
			gap: var(--space-1);
			padding: var(--space-1);
			overflow-x: auto;
		}

		ul {
			display: flex;
		}

		.group-label {
			display: none;
		}

		a {
			white-space: nowrap;
		}
	}

	@media (forced-colors: active) {
		a[aria-current] {
			border: 2px solid Highlight;
		}
	}
</style>
