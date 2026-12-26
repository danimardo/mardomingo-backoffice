// W44 · `/admin/protecciones` (contracts/web-routes.md W44; BE-FR-43, BE-FR-46, BE-FR-53; T313). Límites globales de protección y el
// freno de coste diario. Cambiar un límite pasa por `apps.updateSetting`, que valida, respeta los techos y audita antes y después.
// Liberar el freno exige confirmación y motivo, y queda en la auditoría. Requiere rol de administrador. Cada cambio vuelve con
// `?aviso=saved&auditoria=<id>` y la página enlaza con esa entrada (UX-13; C-54).
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import {
	ceilingConflictsOf,
	DEFAULT_SETTINGS,
	getSetting,
	previewSettingChange,
	updateSetting
} from '$lib/server/features/apps';
import { brakeStatus, releaseBrake } from '$lib/server/features/protections';
import { setMistralBillingError } from '$lib/server/features/notifications';
import { isConfirmed, savedEntryOf, savedRedirect } from '$lib/server/forms/confirmation';
import { reasonRejection } from '$lib/server/forms/reason';
import { AppError } from '$lib/server/shared/errors';
import { failureOf } from '$lib/server/web/actions';
import type { Actions, PageServerLoad } from './$types';

/** Límites de protección que W44 muestra y puede cambiar (BE-FR-43, BE-FR-46, BE-FR-53). */
const PROTECTION_LIMITS = Object.freeze([
	'registrations_per_ip_24h',
	'signup_attempts_per_ip_hour',
	'login_max_failures',
	'login_lock_minutes',
	'login_per_ip_15min',
	'resend_verification_per_ip_hour',
	'password_reset_per_ip_hour',
	'resend_verification_per_email_hour',
	'password_reset_per_email_hour',
	'ai_requests_per_minute',
	'max_concurrent_transcriptions',
	'oauth_authorize_per_ip_minute',
	'oauth_token_failures_per_15min',
	'global_daily_free_cost_brake_eur'
] as const);

/** `true` si la clave es uno de los límites que W44 permite cambiar. Estrecha el tipo sin aserciones. */
function isLimitKey(value: string): value is (typeof PROTECTION_LIMITS)[number] {
	return PROTECTION_LIMITS.some((key) => key === value);
}

function adminOrThrow(locals: App.Locals) {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return access.user;
}

/** Valor de un ajuste como texto para el formulario; vacío si no es número ni texto. */
function valueText(value: unknown): string {
	return typeof value === 'number' || typeof value === 'string' ? String(value) : '';
}

function textOf(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
}

export const load: PageServerLoad = ({ locals, setHeaders, url }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const composition = getComposition();
	return {
		saved: savedEntryOf(url),
		brake: brakeStatus(composition.brake),
		limits: PROTECTION_LIMITS.map((key) => ({
			key,
			value: valueText(getSetting(composition.apps, key)),
			defaultValue: valueText(DEFAULT_SETTINGS[key])
		}))
	};
};

export const actions: Actions = {
	fijarAlertaMistral: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const reason = textOf(form, 'motivo');
		// Motivo de 1 a 500 caracteres (C-55), con el error junto a su campo.
		const rejected = reasonRejection(reason, { scope: 'fijarAlertaMistral' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const entryId = await setMistralBillingError(
			{ ...composition.pricing.alerts, audit: composition.pricing.audit },
			{
				adminId: admin.id,
				error: textOf(form, 'error') === 'true',
				reason
			}
		);
		const back = resolve('/admin/protecciones');
		redirect(303, savedRedirect(back, entryId));
	},
	previsualizarLimites: async ({ locals, request }) => {
		adminOrThrow(locals);
		const form = await request.formData();
		const key = textOf(form, 'clave');
		if (!isLimitKey(key)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const preview = previewSettingChange(getComposition().apps, key, Number(textOf(form, 'valor')));
		return { preview };
	},
	guardarLimites: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		const key = textOf(form, 'clave');
		// `scope` dice a la página qué fila plegable abrir tras un fallo (RD-FR-16).
		const scope = `guardarLimites:${key}`;
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR', scope });
		if (!isLimitKey(key)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope });
		if (rejected !== null) return rejected;
		let entryId: string;
		try {
			entryId = updateSetting(getComposition().apps, {
				actorId: admin.id,
				key,
				value: Number(textOf(form, 'valor')),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) {
				// Bajar un global por debajo de una sobrescritura se rechaza con la lista de apps y valores (D07 = R02).
				const conflicts = ceilingConflictsOf(cause.details);
				if (conflicts.length > 0) return { formError: cause.code, conflicts, scope };
				const failure = failureOf(cause);
				return fail(failure.status, { ...failure.data, scope });
			}
			throw cause;
		}
		const back = resolve('/admin/protecciones');
		redirect(303, savedRedirect(back, entryId));
	},
	liberarFreno: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const reason = textOf(form, 'motivo');
		const rejected = reasonRejection(reason, { scope: 'liberarFreno' });
		if (rejected !== null) return rejected;
		const entryId = releaseBrake(getComposition().brake, { adminId: admin.id, reason });
		const back = resolve('/admin/protecciones');
		// Si el freno ya no estaba activo, nada cambia ni se audita: vuelve sin aviso.
		redirect(303, entryId === null ? back : savedRedirect(back, entryId));
	}
};
