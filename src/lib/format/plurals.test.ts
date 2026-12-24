// Plurales de los textos (spec 007, ID-FR-007; BE-FR-117): la forma la elige el mensaje, no el código que lo llama.
import { describe, expect, it } from 'vitest';
import * as m from '$lib/paraglide/messages.js';
import { creditsPluralCount, formatCredits } from './credits';

describe('[ID-FR-007] plurales en español', () => {
	it.each([
		[1_000_000, 'Saldo: 1 crédito'],
		[2_000_000, 'Saldo: 2 créditos'],
		[0, 'Saldo: 0 créditos'],
		[1_000_000_000_000, 'Saldo: 1.000.000 créditos']
	])('%i µc', (micro, expected) => {
		const count = creditsPluralCount(micro);
		expect(m.payments_balance({ count, credits: formatCredits(micro, 'es-ES') })).toBe(expected);
	});

	it('usa el singular en los textos con días y documentos', () => {
		expect(m.panel_nav_pending({ count: '1' })).toBe('Tienes 1 documento pendiente de aceptar.');
		expect(m.panel_nav_pending({ count: '2' })).toBe('Tienes 2 documentos pendientes de aceptar.');
		expect(m.accounts_invite_gift_expiry({ days: '1' })).toBe('Caducan 1 día después de aceptar.');
		expect(m.notifications_inactivity_body({ years: '1', days: '30' })).toContain(
			'más de 1 año sin actividad. Si no entras en los próximos 30 días'
		);
	});
});
