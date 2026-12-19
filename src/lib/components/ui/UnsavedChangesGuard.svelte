<script lang="ts">
	// Aviso de cambios sin guardar (UXEF INT-002; docs/ui/decisiones.md). Sin diálogo propio: usa el aviso nativo del navegador
	// al cerrar o recargar (`beforeunload`) y un `confirm` al navegar dentro de la web. Marca los cambios en los formularios
	// que envían por POST dentro de `scope` (el documento por defecto) y los da por guardados al enviarlos. Los formularios GET
	// (filtros) no cuentan. Sin JavaScript no hace nada, y el envío sigue funcionando.
	import { beforeNavigate } from '$app/navigation';
	import * as m from '$lib/paraglide/messages.js';

	let dirty = false;

	const isPostForm = (target: EventTarget | null): boolean =>
		target instanceof Element &&
		target.closest('form')?.getAttribute('method')?.toLowerCase() === 'post';

	function onChange(event: Event): void {
		if (isPostForm(event.target)) dirty = true;
	}

	function onSubmit(): void {
		dirty = false;
	}

	function onBeforeUnload(event: BeforeUnloadEvent): void {
		if (!dirty) return;
		event.preventDefault();
	}

	beforeNavigate(({ cancel, type }) => {
		if (!dirty || type === 'form') return;
		// Cerrar o recargar (`leave`) lo avisa el navegador con `beforeunload`; dentro de la web se pregunta aquí.
		if (type === 'leave') {
			cancel();
			return;
		}
		if (!confirm(m.forms_unsaved_confirm())) cancel();
	});
</script>

<svelte:document oninput={onChange} onchange={onChange} onsubmit={onSubmit} />
<svelte:window onbeforeunload={onBeforeUnload} />
