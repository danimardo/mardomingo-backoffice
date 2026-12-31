// W30 · `/panel/facturas`: mientras la factura completa esté oculta (`$lib/shared/full-invoice`), no se ofrece pedirla aunque
// la cuenta tenga compras completadas.
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';
import type { PageData } from './$types';

const header: PageData['headers']['fecha'] = { sortHref: '/panel/facturas', sort: 'none' };
const data: PageData = {
	supportEmail: 'soporte@ejemplo.es',
	account: { signedIn: true, isAdmin: false, avatar: null },
	appearance: { theme: 'system' },
	clientLogLevel: 'info',
	publicWebUrl: 'http://localhost',
	locale: 'es',
	formatTag: 'es-ES',
	enabledLocales: ['es'],
	pendingAcceptancesCount: 0,
	activeAnnouncementsCount: 0,
	column: 'fecha',
	headers: { fecha: header, tipo: header, numero: header, importe: header },
	invoices: [],
	filters: { tipo: '', orden: 'desc' },
	pagination: { page: 1, pages: 1, previousHref: null, nextHref: null, pageHrefs: [] },
	purchases: [{ id: 'pay_1', label: '31/12/2026 · Pack 10 €' }],
	requested: false
};

describe('página de facturas', () => {
	it('con compras completadas no ofrece pedir factura completa', () => {
		const { container } = render(Page, { props: { data, form: null } });

		expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
		expect(container.querySelector('#factura-completa')).toBeNull();
		expect(container.querySelector('form[action*="solicitarFacturaCompleta"]')).toBeNull();
	});
});
