// Faq (rediseño 004, T055): preguntas plegadas con <details>, sin JavaScript.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Faq from './Faq.svelte';

describe('Faq', () => {
	it('cada pregunta es un <details> cerrado con su respuesta, agrupados con el mismo name', () => {
		const { container } = render(Faq, {
			props: {
				title: 'Preguntas',
				items: [
					{ question: '¿Uno?', answer: 'Sí.' },
					{ question: '¿Dos?', answer: 'No.' }
				]
			}
		});

		const details = [...container.querySelectorAll('details')];
		expect(details).toHaveLength(2);
		expect(details.every((d) => !d.open && d.getAttribute('name') === 'faq')).toBe(true);
		expect(screen.getByRole('heading', { name: 'Preguntas' })).toBeTruthy();
		expect(screen.getByText('Sí.')).toBeTruthy();
	});
});
