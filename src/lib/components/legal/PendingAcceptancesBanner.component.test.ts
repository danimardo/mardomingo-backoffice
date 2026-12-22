import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import PendingAcceptancesBanner from './PendingAcceptancesBanner.svelte';

const items = [
	{ document: 'terms', version: '2026-10-11', label: 'Términos de uso', url: '/terminos' },
	{ document: 'privacy', version: '2026-10-11', label: 'Política de privacidad', url: null }
];

describe('PendingAcceptancesBanner', () => {
	it('[BE-FR-70/CA2] las casillas nacen sin marcar, con el componente de marca y el valor documento:versión', () => {
		const { container } = render(PendingAcceptancesBanner, { props: { items, failed: false } });

		const boxes = screen.getAllByRole('checkbox');
		expect(boxes.map((box) => (box as HTMLInputElement).value)).toEqual([
			'terms:2026-10-11',
			'privacy:2026-10-11'
		]);
		for (const box of boxes) {
			expect(box).toHaveProperty('checked', false);
			expect(box.getAttribute('name')).toBe('documents');
			expect(box.closest('.checkbox')).not.toBeNull();
		}
		expect(screen.getByRole('checkbox', { name: /Términos de uso/ })).toBeTruthy();
		expect(container.querySelectorAll('a')).toHaveLength(1);
	});
});
