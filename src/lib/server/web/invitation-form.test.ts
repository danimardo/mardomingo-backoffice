// Lectura del formulario de invitación (spec 009; IN-FR-002, 006, 008).
import { describe, expect, it } from 'vitest';
import { invitationFormValues, parseInvitationForm } from './invitation-form';

function parse(overrides: Record<string, string> = {}) {
	const form = new FormData();
	const fields = {
		correo: ' Ana@Ejemplo.es ',
		creditos: '1000',
		caducidad: 'dias',
		dias: '90',
		mensaje: '',
		motivo: 'alta de prueba',
		...overrides
	};
	for (const [key, value] of Object.entries(fields)) form.set(key, value);
	return parseInvitationForm(invitationFormValues(form));
}

describe('parseInvitationForm [BE-FR-108/CA1]', () => {
	it('[BE-FR-121] el idioma es español si no se elige y se rechaza uno que no existe', () => {
		expect(parse()).toMatchObject({ data: { locale: 'es' } });
		expect(parse({ idioma: 'en' })).toMatchObject({ data: { locale: 'en' } });
		expect(parse({ idioma: 'xx' })).toMatchObject({
			ok: false,
			errors: { idioma: 'validation_invalid' }
		});
	});

	it('normaliza el correo y deja el mensaje vacío como ausente', () => {
		expect(parse()).toEqual({
			ok: true,
			data: {
				email: 'ana@ejemplo.es',
				credits: 1000,
				expiryDays: 90,
				message: null,
				noDailyCap: false,
				reason: 'alta de prueba',
				locale: 'es'
			}
		});
	});

	it('admite importe 0, sin caducidad y sin tope diario', () => {
		expect(parse({ creditos: '0', caducidad: 'sin', dias: '', sinTope: 'true' })).toMatchObject({
			ok: true,
			data: { credits: 0, expiryDays: null, noDailyCap: true }
		});
	});

	it('devuelve el código de cada campo no válido', () => {
		expect(
			parse({ correo: 'no', creditos: '1,5', dias: '366', mensaje: 'a'.repeat(501), motivo: ' ' })
		).toEqual({
			ok: false,
			errors: {
				correo: 'validation_invalid',
				creditos: 'credits_invalid',
				dias: 'days_invalid',
				mensaje: 'message_too_long',
				motivo: 'validation_required'
			}
		});
		expect(parse({ creditos: '100001' })).toMatchObject({
			errors: { creditos: 'credits_invalid' }
		});
		expect(parse({ correo: '' })).toMatchObject({ errors: { correo: 'validation_required' } });
	});
});
