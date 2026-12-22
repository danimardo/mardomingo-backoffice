import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import BalanceHero from './BalanceHero.svelte';

const stats = createRawSnippet(() => ({ render: () => '<div>Gastado</div>' }));

describe('BalanceHero', () => {
	it('muestra el saldo ya formateado con su etiqueta, sin recalcularlo', () => {
		render(BalanceHero, {
			props: { label: 'Tu saldo', amount: '12.345.678,90 créditos', secondary: '≈ 123.456,78 €' }
		});

		expect(screen.getByRole('region', { name: 'Tu saldo' })).toBeTruthy();
		expect(screen.getByText('12.345.678,90 créditos')).toBeTruthy();
		expect(screen.getByText('≈ 123.456,78 €')).toBeTruthy();
	});

	it('las cifras secundarias solo aparecen si se pasan', () => {
		const { container, unmount } = render(BalanceHero, {
			props: { label: 'Saldo', amount: '0,00', stats }
		});
		expect(container.querySelector('.stats')?.textContent).toBe('Gastado');
		unmount();

		const plain = render(BalanceHero, { props: { label: 'Saldo', amount: '0,00' } });
		expect(plain.container.querySelector('.stats')).toBeNull();
	});

	it('la cifra no se parte, reduce su tamaño con clamp() y tiene alternativa opaca (UX-21)', () => {
		const source = readFileSync('src/lib/components/ui/BalanceHero.svelte', 'utf-8');

		expect(source).toContain('white-space: nowrap');
		expect(source).toContain('font-variant-numeric: tabular-nums');
		expect(source).toMatch(/font-size: clamp\(/);
		expect(source).toContain('prefers-reduced-transparency: reduce');
	});
});
