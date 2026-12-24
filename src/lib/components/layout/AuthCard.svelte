<script lang="ts">
	// Tarjeta de las páginas de cuenta (entrar, registrarse, recuperar, verificar, confirmar y salir; T461, DS-11). Es una
	// superficie **opaca** (16.3: bajo formularios no va cristal), centrada y de ancho de lectura, con el título como `h1`
	// de la página. Ordena sus formularios con espacio entre campos y las listas de enlaces sin viñetas. Solo tokens.
	import type { Snippet } from 'svelte';

	interface Props {
		/** Título de la página: se pinta como `h1` (igual que el `<title>`, 16.5). */
		title: string;
		children: Snippet;
	}

	let { title, children }: Props = $props();
</script>

<section class="card" data-surface="solid">
	<h1>{title}</h1>
	{@render children()}
</section>

<style>
	.card {
		width: min(100%, 27.5rem);
		margin: 0 auto;
		padding: var(--space-8);
		background: var(--surface-solid-card);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-card-default);
		/* Un correo o un identificador largos parten de línea en lugar de desbordar a 320 px. */
		overflow-wrap: anywhere;
	}

	.card :global(h1) {
		margin-block: 0 var(--space-4);
	}

	.card :global(form) {
		display: grid;
		/* minmax(0, …): el ancho natural de un input (Firefox lo calcula mayor) no ensancha la columna ni desborda a 320 px. */
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-4);
		margin-block: var(--space-4);
	}

	/* Grupos de casillas (documentos y edad del registro): sin borde del navegador, con espacio entre opciones y una leyenda
	   con el mismo aspecto que las etiquetas de campo. */
	.card :global(fieldset) {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		border: 0;
		min-inline-size: 0;
	}

	.card :global(legend) {
		padding: 0;
		margin-block-end: var(--space-1);
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-control);
		color: var(--color-text-secondary);
	}

	.card :global(fieldset p) {
		margin: 0;
	}

	/* Enlaces secundarios en una fila que envuelve (login: «He olvidado…» a la izquierda y «Crear una cuenta» a la derecha).
	   Solo las listas sin clase: una lista de contenido con clase propia (p. ej. los permisos de `/autorizar`) conserva sus viñetas. */
	.card :global(ul:not([class])) {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--space-2) var(--space-4);
		margin: var(--space-4) 0 0;
		padding: 0;
		list-style: none;
	}

	@media (max-width: 40rem) {
		.card {
			padding: var(--space-5);
		}
	}
</style>
