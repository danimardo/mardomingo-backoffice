<script lang="ts">
	// Foto de perfil en círculo o, sin ella, las iniciales (spec 011, BE-FR-130). Es siempre una imagen con nombre: el texto
	// alternativo lo pone quien lo usa; vacío, el avatar es decorativo (junto a un texto que ya lo nombra).
	interface Props {
		/** Dirección de la foto, ya resuelta; `null` pinta las iniciales. */
		src: string | null;
		initials: string;
		alt: string;
		size?: 'small' | 'large';
	}

	let { src, initials, alt, size = 'small' }: Props = $props();
</script>

{#if src !== null}
	<img class="avatar {size}" {src} {alt} width="256" height="256" />
{:else if alt !== ''}
	<span class="avatar initials {size}" role="img" aria-label={alt}>{initials}</span>
{:else}
	<span class="avatar initials {size}" aria-hidden="true">{initials}</span>
{/if}

<style>
	.avatar {
		display: inline-grid;
		flex: none;
		place-items: center;
		box-sizing: border-box;
		inline-size: 1.75rem;
		block-size: 1.75rem;
		border: 1px solid var(--border-default);
		border-radius: 50%;
		object-fit: cover;
	}

	.large {
		inline-size: 6rem;
		block-size: 6rem;
	}

	.initials {
		background: var(--surface-secondary);
		color: var(--color-text-primary);
		font-family: var(--font-ui);
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-control);
		line-height: 1;
	}

	.initials.large {
		font-size: var(--font-size-xl);
	}
</style>
