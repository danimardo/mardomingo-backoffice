import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import Chip from './Chip.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

describe('Chip', () => {
	it('lleva siempre el texto del estado, además del tono', () => {
		render(Chip, { props: { tone: 'warn', children: text('Exige reaceptación') } });

		expect(screen.getByText('Exige reaceptación')).toBeTruthy();
	});

	it.each(['neutral', 'ok', 'warn', 'bad', 'muted'] as const)(
		'el tono %s se aplica como clase',
		(tone) => {
			const { container } = render(Chip, { props: { tone, children: text('x') } });

			expect(container.querySelector(`.chip.${tone}`)).not.toBeNull();
		}
	);
});
