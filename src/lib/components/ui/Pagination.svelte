<!-- @promovido-de navigation/Pagination.svelte -->
<script lang="ts">
	// Estados: página actual con `aria-current="page"` y, con una sola página, no se muestra. Teclado: enlaces GET enfocables,
	// sin JavaScript. Temas: colores de tokens en claro y oscuro. Efectos reducidos: sin transiciones ni cristal propios.
	// Paginación de las listas (DS-06; T255). Enlaces GET que conservan los filtros (`hrefFor` los compone); la página actual
	// lleva `aria-current="page"` y se anuncia como texto, no solo por color.
	import * as m from '$lib/paraglide/messages.js';
	import { pageWindow } from '$lib/shared/sorting';

	let {
		current,
		total,
		hrefFor
	}: { current: number; total: number; hrefFor: (page: number) => string } = $props();
	// Con muchas páginas solo se enlazan la primera, la última y las vecinas (BE-FR-116).
	const pages = $derived(pageWindow(current, Math.max(total, 1)));
</script>

{#if total > 1}
	<nav aria-label={m.pagination_label()}>
		<ul class="pages">
			{#if current > 1}
				{@const previous = hrefFor(current - 1)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta la compone el llamador con resolve(), como Button -->
					<a href={previous}>{m.pagination_previous()}</a>
				</li>
			{/if}
			{#each pages as page, index (index)}
				{#if page === null}
					<li class="gap" aria-hidden="true">…</li>
				{:else}
					{@const href = hrefFor(page)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta la compone el llamador con resolve(), como Button -->
						<a {href} aria-current={page === current ? 'page' : undefined}>
							{m.pagination_page({ page: String(page) })}
						</a>
					</li>
				{/if}
			{/each}
			{#if current < total}
				{@const next = hrefFor(current + 1)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta la compone el llamador con resolve(), como Button -->
					<a href={next}>{m.pagination_next()}</a>
				</li>
			{/if}
		</ul>
	</nav>
{/if}

<style>
	.pages {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		list-style: none;
		padding: 0;
	}
	.gap {
		align-self: center;
		color: var(--text-muted);
	}
	.pages a {
		display: inline-block;
		min-width: 44px;
		min-height: 44px;
		padding: 0.5rem 0.75rem;
		text-align: center;
		border: 1px solid var(--border-subtle);
		border-radius: 0.5rem;
	}
	.pages a[aria-current='page'] {
		font-weight: var(--font-weight-control);
		border-color: var(--border-accent-strong);
	}
</style>
