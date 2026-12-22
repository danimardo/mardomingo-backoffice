// Barra lateral de administración (RD-FR-15): grupos con nombre, `aria-current` en la sección actual y enlaces nativos.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import AdminSidebar from './AdminSidebar.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/admin/usuarios') } }));

const groups = [
	{
		label: 'Operación',
		links: [
			{ href: '/admin', label: 'Inicio' },
			{ href: '/admin/usuarios', label: 'Usuarios' }
		]
	},
	{ label: 'Control', links: [{ href: '/admin/auditoria', label: 'Auditoría' }] }
];

describe('AdminSidebar', () => {
	it('agrupa los enlaces con nombre dentro de una navegación con nombre', () => {
		render(AdminSidebar, { props: { groups, label: 'Navegación de administración' } });

		expect(
			screen.getByRole('navigation', { name: 'Navegación de administración' })
		).toBeInTheDocument();
		expect(screen.getByRole('list', { name: 'Operación' })).toBeInTheDocument();
		expect(screen.getByRole('list', { name: 'Control' })).toBeInTheDocument();
		for (const link of screen.getAllByRole('link')) expect(link).toHaveAttribute('href');
	});

	it('marca solo la sección actual', () => {
		render(AdminSidebar, { props: { groups, label: 'Navegación de administración' } });

		expect(screen.getByRole('link', { name: 'Usuarios' })).toHaveAttribute('aria-current', 'page');
		expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
	});
});
