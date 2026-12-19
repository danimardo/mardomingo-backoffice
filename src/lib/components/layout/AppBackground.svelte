<script lang="ts">
	// Fondo ambiental: solo decorativo, oculto para las tecnologías de apoyo. Los degradados son tokens (tokens.css).
	// Deriva lenta de las manchas (T457, DS-11): solo transform, sin repintar ni mover el layout; quieta con
	// prefers-reduced-motion.
</script>

<div class="ambient" aria-hidden="true">
	<span class="blob blob-1"></span>
	<span class="blob blob-2"></span>
</div>

<style>
	.ambient {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		background: var(--gradient-app-bg);
		pointer-events: none;
	}

	.blob {
		position: absolute;
		border-radius: 50%;
		filter: blur(var(--blur-hero));
	}

	.blob-1 {
		width: 42rem;
		height: 42rem;
		right: -12rem;
		top: -14rem;
		background: var(--gradient-blob-1);
		opacity: var(--blob-1-opacity);
		animation: drift-1 56s ease-in-out infinite alternate;
	}

	.blob-2 {
		width: 36rem;
		height: 36rem;
		left: -10rem;
		bottom: -16rem;
		background: var(--gradient-blob-2);
		box-shadow: var(--shadow-blob-2);
		opacity: var(--blob-2-opacity);
		animation: drift-2 44s ease-in-out infinite alternate;
	}

	.blob {
		will-change: transform;
	}

	@keyframes drift-1 {
		from {
			transform: translate3d(0, 0, 0) scale(1);
		}
		to {
			transform: translate3d(-6rem, 5rem, 0) scale(1.08);
		}
	}

	@keyframes drift-2 {
		from {
			transform: translate3d(0, 0, 0) scale(1);
		}
		to {
			transform: translate3d(7rem, -4rem, 0) scale(1.06);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.blob {
			animation: none;
			will-change: auto;
		}
	}
</style>
