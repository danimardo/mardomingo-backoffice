// Rangos predefinidos de fechas (BE-FR-114): enlaces GET con el activo marcado.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import RangeShortcuts from './RangeShortcuts.svelte';

describe('RangeShortcuts', () => {
	it('enlaza cada rango y marca solo el activo', () => {
		render(RangeShortcuts, {
			props: {
				label: 'Rangos',
				items: [
					{ label: '7 días', href: '?desde=a', current: false },
					{ label: '30 días', href: '?desde=b', current: true }
				]
			}
		});

		expect(screen.getByRole('navigation', { name: 'Rangos' })).toBeTruthy();
		expect(screen.getByRole('link', { name: '7 días' }).getAttribute('href')).toBe('?desde=a');
		expect(screen.getByRole('link', { name: '30 días' }).getAttribute('aria-current')).toBe('true');
		expect(screen.getByRole('link', { name: '7 días' }).getAttribute('aria-current')).toBeNull();
	});
});
