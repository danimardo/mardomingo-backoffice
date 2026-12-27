// Layout del panel: las pestañas alcanzan todas las secciones, incluido el perfil.
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import * as m from '$lib/paraglide/messages.js';
import Layout from './+layout.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/panel/perfil') } }));

const data = {
	supportEmail: 'soporte@ejemplo.es',
	account: { signedIn: true, isAdmin: false, avatar: null },
	appearance: { theme: 'system' as const },
	clientLogLevel: 'info' as const,
	publicWebUrl: 'http://localhost',
	locale: 'es' as const,
	formatTag: 'es-ES',
	enabledLocales: ['es' as const],
	pendingAcceptancesCount: 0,
	activeAnnouncementsCount: 0
};
const children = createRawSnippet(() => ({ render: () => '<p>contenido</p>' }));

describe('layout del panel', () => {
	it('las pestañas incluyen el perfil y marcan la página actual', () => {
		render(Layout, { props: { data, children } });

		const perfil = screen.getByRole('link', { name: m.profile_title() });
		expect(perfil).toHaveAttribute('href', '/panel/perfil');
		expect(perfil).toHaveAttribute('aria-current', 'page');
	});
});
