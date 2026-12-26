<script lang="ts">
	// Estados: sin sesión (enlaces de entrada y registro) o con sesión (menú cerrado o abierto, con «Administración» solo para
	// administradores). Teclado: Enter o Espacio abren el `<summary>` y los enlaces son nativos; con JavaScript se cierra al
	// elegir, al pulsar fuera y con Escape (sin él no hay Escape, T361). Temas: tokens en claro y oscuro. Efectos reducidos: fondo sólido, sin cristal ni transiciones.
	// Menú de cuenta de la cabecera (T044; 16.5). Sin sesión, «Entrar» y «Crear cuenta»; con sesión, un menú con el panel, la
	// administración (solo a quien pasa su guarda) y «Salir». Es un `<details>`: abre y cierra sin JavaScript y el teclado
	// lo maneja el navegador. «Salir» lleva a la página de cierre de sesión (W15), que lo hace por formulario. Los enlaces en
	// reposo van subrayados: excepción aprobada por el propietario a DS-10 (2026-10-25), porque el color solo no basta (WCAG 1.4.1).
	import { resolve } from '$app/paths';
	import Avatar from '../ui/Avatar.svelte';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		signedIn: boolean;
		isAdmin: boolean;
		/** Foto (su fecha) o iniciales de quien ha entrado (spec 011). */
		avatar?: { readonly initials: string; readonly version: number | null } | null;
	}

	let { signedIn, isAdmin, avatar = null }: Props = $props();

	// El menú vive en la cabecera, que no se recarga al navegar en el cliente: se cierra al elegir, al pulsar fuera y con
	// Escape. Sin JavaScript sigue siendo el `<details>` nativo.
	let menu: HTMLDetailsElement | undefined = $state();

	function close(): void {
		if (menu) menu.open = false;
	}

	function closeOnOutsideClick(event: MouseEvent): void {
		if (event.target instanceof Node && !menu?.contains(event.target)) close();
	}

	function closeOnEscape(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !menu?.open) return;
		close();
		menu.querySelector('summary')?.focus();
	}
</script>

<svelte:window onclick={closeOnOutsideClick} onkeydown={closeOnEscape} />

{#if signedIn}
	<details class="menu" bind:this={menu}>
		<summary>
			{#if avatar !== null}
				<span class="avatar-slot">
					<Avatar
						initials={avatar.initials}
						src={avatar.version === null
							? null
							: `${resolve('/panel/perfil/foto')}?v=${String(avatar.version)}`}
						alt=""
					/>
				</span>
			{/if}
			{m.account_menu_label()}
		</summary>
		<ul>
			<li><a href={resolve('/panel')} onclick={close}>{m.account_my_account()}</a></li>
			{#if isAdmin}
				<li><a href={resolve('/admin')} onclick={close}>{m.account_admin()}</a></li>
			{/if}
			<li><a href={resolve('/logout')} onclick={close}>{m.account_sign_out()}</a></li>
		</ul>
	</details>
{:else}
	<ul class="session">
		<li><a href={resolve('/login')}>{m.account_sign_in()}</a></li>
		<li><a href={resolve('/registro')}>{m.layout_nav_register()}</a></li>
	</ul>
{/if}

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.session {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	a,
	summary {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 var(--space-3);
		text-decoration: none;
		cursor: pointer;
	}

	a,
	summary {
		border-radius: 999px;
		color: var(--color-text-secondary);
		font-size: var(--font-size-sm);
	}

	a:hover,
	summary:hover {
		color: var(--color-text-primary);
		background: var(--hover-tint);
	}

	.session li:last-child a {
		background: var(--surface-button-primary);
		color: var(--color-on-primary);
	}

	.session li:last-child a:hover {
		background: var(--interactive-hover);
		color: var(--color-on-primary);
	}

	a:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--color-focus-ring);
		outline-offset: 2px;
	}

	.avatar-slot {
		display: inline-flex;
		margin-inline-end: var(--space-2);
	}

	.menu {
		position: relative;
	}

	.menu ul {
		position: absolute;
		inset-inline-end: 0;
		z-index: 10;
		min-width: 12rem;
		padding: var(--space-2);
		background: var(--surface-solid-chrome);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md, 0.5rem);
	}

	.menu li a {
		display: flex;
	}

	/* En móvil, menos relleno lateral para que los tres enlaces de la cabecera quepan en una fila a 320 px. */
	@media (max-width: 40rem) {
		a,
		summary {
			padding: 0 var(--space-2);
		}
	}
</style>
