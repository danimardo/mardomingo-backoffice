// Layout de administración (RD-FR-15; contracts/ui-contract.md §5.6): con la barra lateral, tres grupos y las diez
// secciones; con `'tabs'`, `PanelNav` y todas las secciones siguen alcanzables.
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import * as m from '$lib/paraglide/messages.js';
import Layout from './+layout.svelte';

const style = vi.hoisted(() => ({ value: 'sidebar' }));

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/admin') } }));
vi.mock('$app/navigation', () => ({ beforeNavigate: () => undefined }));
vi.mock('./admin-nav', async (original) => ({
	...(await original()),
	get ADMIN_NAV_STYLE() {
		return style.value;
	}
}));

const SECTIONS = [
	'',
	'/usuarios',
	'/facturacion',
	'/apps',
	'/economia',
	'/anuncios',
	'/protecciones',
	'/estadisticas',
	'/legal',
	'/auditoria'
] as const;
const data = {
	supportEmail: 'soporte@ejemplo.es',
	account: { signedIn: true, isAdmin: true, avatar: null },
	appearance: { theme: 'system' as const },
	clientLogLevel: 'info' as const,
	publicWebUrl: 'http://localhost',
	locale: 'es' as const,
	formatTag: 'es-ES',
	enabledLocales: ['es' as const],
	isAdmin: true as const,
	links: SECTIONS.map((section) => ({
		href: `/admin${section}` as const,
		label: m.admin_nav_home()
	})),
	brakeActive: false,
	alertsHref: '/admin' as const,
	alertsActiveCount: 0
};
const children = createRawSnippet(() => ({ render: () => '<p>contenido</p>' }));
const hrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('layout de administración', () => {
	it('con barra lateral, tres grupos y las diez secciones', () => {
		style.value = 'sidebar';
		render(Layout, { props: { data, children } });

		expect(screen.getAllByRole('list')).toHaveLength(3);
		expect(hrefs().sort()).toEqual(data.links.map((link) => link.href).sort());
	});

	it('con pestañas, todas las secciones siguen alcanzables', () => {
		style.value = 'tabs';
		render(Layout, { props: { data, children } });

		expect(screen.getAllByRole('list')).toHaveLength(1);
		expect(hrefs()).toEqual(data.links.map((link) => link.href));
	});
});
