import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import FieldHelp from './FieldHelp.svelte';

const HELP = { purpose: 'Identifica la app.', example: 'mi-app' };

describe('FieldHelp', () => {
	it('tiene un botón con nombre «Ayuda sobre {subject}» que abre su panel sin JavaScript', () => {
		render(FieldHelp, { props: { id: 'slug', subject: 'Slug', help: HELP } });

		const button = screen.getByRole('button', { name: 'Ayuda sobre Slug' });
		expect(button.getAttribute('type')).toBe('button');
		expect(button.getAttribute('popovertarget')).toBe('slug-help');
		expect(button.getAttribute('aria-label')).toBeNull();
		expect(document.getElementById('slug-help')?.getAttribute('popover')).toBe('auto');
	});

	it('muestra solo las partes presentes y un botón para cerrar', () => {
		render(FieldHelp, { props: { id: 'slug', subject: 'Slug', help: HELP } });

		const panel = document.getElementById('slug-help');
		expect(panel?.textContent).toContain('Para qué sirve');
		expect(panel?.textContent).toContain('Ejemplo y formato');
		expect(panel?.textContent).not.toContain('Qué pasa al guardar');
		expect(panel?.textContent).not.toContain('Recomendado');
		const close = panel?.querySelector('button');
		expect(close?.getAttribute('popovertargetaction')).toBe('hide');
		expect(close?.getAttribute('type')).toBe('button');
		expect(close?.textContent).toContain('Cerrar');
	});
});
