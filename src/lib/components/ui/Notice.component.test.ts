import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import Notice from './Notice.svelte';

function text(value: string) {
	return createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));
}

describe('Notice', () => {
	it('por defecto es informativo: se anuncia como estado, no como alerta', () => {
		render(Notice, { props: { children: text('Te hemos enviado un email.') } });

		expect(screen.getByRole('status').textContent).toContain('Te hemos enviado un email.');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('el tono de peligro se anuncia como alerta', () => {
		render(Notice, { props: { tone: 'danger', children: text('No se ha podido enviar.') } });

		expect(screen.getByRole('alert').textContent).toContain('No se ha podido enviar.');
	});
});

describe('Notice: punto de color y bordes por tono (RD-FR-09)', () => {
	it('lleva un punto decorativo oculto a los lectores de pantalla y el texto del aviso', () => {
		const { container } = render(Notice, {
			props: { tone: 'warning', children: text('El saldo es bajo.') }
		});

		const dot = container.querySelector('.dot');
		expect(dot?.getAttribute('aria-hidden')).toBe('true');
		expect(dot?.textContent).toBe('');
		expect(screen.getByRole('status').textContent).toContain('El saldo es bajo.');
	});

	it('cada tono tiene su clase y solo el error se anuncia como alerta', () => {
		for (const tone of ['info', 'success', 'warning', 'danger'] as const) {
			const { container, unmount } = render(Notice, { props: { tone, children: text('x') } });
			expect(container.querySelector(`.notice-${tone}`)).not.toBeNull();
			expect(container.querySelector('[role="alert"]') !== null).toBe(tone === 'danger');
			unmount();
		}
	});
});
