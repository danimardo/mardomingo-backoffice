import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import DetailList from './DetailList.svelte';

describe('DetailList', () => {
	it('es una lista de definiciones con un par etiqueta/valor por fila', () => {
		const { container } = render(DetailList, {
			props: {
				items: [
					{ label: 'Estado', value: 'Activa' },
					{ label: 'Identificador', value: 'a1b2c3', mono: true }
				]
			}
		});

		expect(container.querySelectorAll('dt')).toHaveLength(2);
		expect([...container.querySelectorAll('dd')].map((d) => d.textContent)).toEqual([
			'Activa',
			'a1b2c3'
		]);
		expect(container.querySelectorAll('dd.mono')).toHaveLength(1);
	});
});
