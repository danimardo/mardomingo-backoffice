// Grupo de casillas (DS-06; T302): fieldset con legend, ninguna casilla premarcada y cada casilla con su etiqueta.
import { render, screen } from '@testing-library/svelte';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import CheckboxGroup from './CheckboxGroup.svelte';

const OPTIONS = [
	{ value: 'replacements', label: 'Reemplazos' },
	{ value: 'prompts', label: 'Prompts' }
];

describe('CheckboxGroup', () => {
	it('es un fieldset con su legend y una casilla por opción', () => {
		render(CheckboxGroup, {
			props: { id: 'cats', name: 'categorias', legend: 'Categorías', options: OPTIONS }
		});

		expect(screen.getByRole('group', { name: 'Categorías' })).toBeInTheDocument();
		expect(screen.getByRole('checkbox', { name: 'Reemplazos' })).toBeInTheDocument();
		expect(screen.getByRole('checkbox', { name: 'Prompts' })).toBeInTheDocument();
	});

	it('ninguna casilla viene marcada si el llamador no la marca', () => {
		render(CheckboxGroup, {
			props: { id: 'cats', name: 'categorias', legend: 'Categorías', options: OPTIONS }
		});

		for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
	});

	it('marca solo las opciones que llegan como seleccionadas', () => {
		render(CheckboxGroup, {
			props: {
				id: 'cats',
				name: 'categorias',
				legend: 'Categorías',
				options: OPTIONS,
				selected: ['prompts']
			}
		});

		expect(screen.getByRole('checkbox', { name: 'Prompts' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Reemplazos' })).not.toBeChecked();
	});

	it('el error se anuncia con texto y el grupo lo describe', () => {
		render(CheckboxGroup, {
			props: {
				id: 'cats',
				name: 'categorias',
				legend: 'Categorías',
				options: OPTIONS,
				error: 'Elige al menos una.'
			}
		});

		expect(screen.getByRole('group', { name: 'Categorías' })).toHaveAccessibleDescription(
			'Elige al menos una.'
		);
	});

	it('la descripción va dentro del fieldset y el grupo la describe', () => {
		render(CheckboxGroup, {
			props: {
				id: 'cats',
				name: 'categorias',
				legend: 'Categorías',
				options: OPTIONS,
				description: 'Esta categoría puede contener datos personales.'
			}
		});

		const group = screen.getByRole('group', { name: 'Categorías' });
		expect(group).toHaveAccessibleDescription('Esta categoría puede contener datos personales.');
		expect(group.querySelector('#cats-desc')).not.toBeNull();
	});

	it('con descripción y error, el grupo los describe a la vez', () => {
		render(CheckboxGroup, {
			props: {
				id: 'cats',
				name: 'categorias',
				legend: 'Categorías',
				options: OPTIONS,
				description: 'Aviso.',
				error: 'Elige al menos una.'
			}
		});

		expect(screen.getByRole('group', { name: 'Categorías' })).toHaveAccessibleDescription(
			'Aviso. Elige al menos una.'
		);
	});
});

describe('CheckboxGroup: aspecto con el color de marca (RD-FR-05)', () => {
	const source = readFileSync('src/lib/components/ui/CheckboxGroup.svelte', 'utf-8');

	it('dibuja la casilla con CSS, sin icono, y la rellena con el color de marca al marcarse', () => {
		expect(source).toContain('appearance: none');
		expect(source).toContain('.option input::after');
		expect(source).toMatch(/\.option input:checked \{[^}]*var\(--interactive-primary\)/);
		expect(source).toContain('var(--color-on-primary)');
		expect(source).not.toContain('<Icon name="check"');
	});

	it('tiene foco visible y un caso de colores forzados', () => {
		expect(source).toContain(':focus-visible');
		expect(source).toContain('forced-colors: active');
	});
});
