import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import IncludedList from './IncludedList.svelte';

describe('IncludedList', () => {
	it('es una lista real con un elemento por ventaja', () => {
		render(IncludedList, { props: { items: ['Transcripción', 'Voz', 'Imagen'] } });

		expect(screen.getByRole('list')).toBeTruthy();
		expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
			'Transcripción',
			'Voz',
			'Imagen'
		]);
	});
});
