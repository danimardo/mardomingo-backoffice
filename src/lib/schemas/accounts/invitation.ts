// Formulario de aceptación de una invitación (spec 009; contracts/web-routes.md; IN-FR-016). Estricto: un campo desconocido se
// rechaza. Las casillas son obligatorias y nunca vienen premarcadas. El enlace viaja en la URL, no en el formulario, y no hay
// captcha: el enlace ya demuestra quién es.
import * as z from 'zod';
import * as m from '$lib/paraglide/messages.js';
import { PASSWORD_MAX, PASSWORD_MIN } from './register';

export const AcceptInvitationSchema = z
	.strictObject({
		password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
		passwordConfirm: z.string().max(PASSWORD_MAX),
		acceptTerms: z.literal(true),
		acceptPrivacy: z.literal(true),
		acceptAup: z.literal(true),
		ageDeclaration: z.literal(true),
		versionTerms: z.string().min(1).max(64),
		versionPrivacy: z.string().min(1).max(64),
		versionAup: z.string().min(1).max(64)
	})
	.refine((data) => data.password === data.passwordConfirm, {
		path: ['passwordConfirm'],
		error: () => m.accounts_password_mismatch()
	});
