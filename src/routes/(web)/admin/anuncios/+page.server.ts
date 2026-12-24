// W49 · `/admin/anuncios` (contracts/web-routes.md W49; BE-FR-85; T315). Lista de anuncios, creación y desactivación. Cada cambio
// queda en la auditoría y vuelve con `?aviso=saved&auditoria=<id>`, que la página enlaza (UX-13; C-54). Las fechas se leen en UTC
// (`AAAA-MM-DDTHH:MM`). Requiere rol de administrador.
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import {
	createAnnouncement,
	updateAnnouncement,
	validatedAnnouncement,
	deactivateAnnouncement,
	listAnnouncements,
	appOptionsForAnnouncements,
	announcementTranslationsOf,
	updateAnnouncementTranslations,
	type AnnouncementInput
} from '$lib/server/features/apps';
import { AppError } from '$lib/server/shared/errors';
import { isConfirmed, savedEntryOf, savedRedirect } from '$lib/server/forms/confirmation';
import { reasonRejection } from '$lib/server/forms/reason';
import { failureOf } from '$lib/server/web/actions';
import { parseUtcMinute } from '$lib/server/web/datetime-field';
import { submitTranslations } from '$lib/server/web/translations-form';
import { ANNOUNCEMENT_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
import { toEpochMs } from '$lib/shared/time';
import type { Actions, PageServerLoad } from './$types';

function adminOrThrow(locals: App.Locals) {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	return access.user;
}

function textOf(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
}

export const load: PageServerLoad = ({ locals, setHeaders, url }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const composition = getComposition();
	const translations = announcementTranslationsOf(composition.apps);
	return {
		saved: savedEntryOf(url),
		apps: appOptionsForAnnouncements(composition.adminAnnouncements),
		announcements: listAnnouncements(composition.adminAnnouncements).map((row) => ({
			id: row.id,
			appId: row.appId,
			level: row.level,
			message: row.message,
			startsAt: new Date(row.startsAt).toISOString(),
			endsAt: row.endsAt === null ? null : new Date(row.endsAt).toISOString(),
			active: row.active,
			translations: translations.get(row.id) ?? {}
		}))
	};
};

const FIELDS = Object.freeze([
	'appId',
	'nivel',
	'mensaje',
	'enlace',
	'inicio',
	'fin',
	'minVersion',
	'maxVersion'
]);

/** Lo escrito en el formulario, con prefijo del formulario (`crear.` o `guardar.`), para repintarlo sin JavaScript tras un fallo (UXEF FORM-005). */
function valuesOf(form: FormData, prefix: 'crear' | 'guardar'): Record<string, string> {
	return Object.fromEntries(FIELDS.map((key) => [`${prefix}.${key}`, textOf(form, key)]));
}

/** Fechas mal escritas: el error va al campo que falla, con el formato esperado (F-019). */
type DateErrors = Readonly<Record<string, string>>;

/** Lee el anuncio del formulario (crear, previsualizar y guardar comparten campos). Devuelve los errores de fecha por campo si no son válidas. */
function announcementOf(
	form: FormData
): { readonly input: AnnouncementInput } | { readonly errors: DateErrors } {
	const start = parseUtcMinute(textOf(form, 'inicio'));
	const end = parseUtcMinute(textOf(form, 'fin'));
	const errors: Record<string, string> = {};
	// El inicio es obligatorio: vacío también es un error.
	if (start.kind !== 'ok') errors.inicio = 'date_invalid';
	if (end.kind === 'invalid') errors.fin = 'date_invalid';
	if (start.kind !== 'ok' || end.kind === 'invalid') return { errors };
	const startsAt = start.ms;
	const endsRaw = end.kind === 'ok' ? end.ms : null;
	const appValue = textOf(form, 'appId');
	return {
		input: {
			appId: appValue === '' ? null : appValue,
			level: textOf(form, 'nivel'),
			message: textOf(form, 'mensaje'),
			link: textOf(form, 'enlace') || null,
			startsAt: toEpochMs(startsAt),
			endsAt: endsRaw === null ? null : toEpochMs(endsRaw),
			minVersion: textOf(form, 'minVersion') || null,
			maxVersion: textOf(form, 'maxVersion') || null
		}
	};
}

export const actions: Actions = {
	guardarTraducciones: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		const id = textOf(form, 'anuncioId');
		const result = submitTranslations(form, {
			scope: `traducciones:${id}`,
			fields: Object.keys(ANNOUNCEMENT_TRANSLATION_LIMITS),
			save: (translations, reason) =>
				updateAnnouncementTranslations(getComposition().adminAnnouncements, {
					actorId: admin.id,
					id,
					translations,
					reason
				})
		});
		if (result.kind === 'failure') return result.failure;
		const back = resolve('/admin/anuncios');
		redirect(303, savedRedirect(back, result.entryId));
	},
	previsualizar: async ({ locals, request }) => {
		adminOrThrow(locals);
		const form = await request.formData();
		const parsed = announcementOf(form);
		if ('errors' in parsed)
			return fail(400, { errors: parsed.errors, values: valuesOf(form, 'crear') });
		const input = parsed.input;
		try {
			return { preview: validatedAnnouncement(input) };
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause, valuesOf(form, 'crear'));
			throw cause;
		}
	},
	guardar: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		const parsed = announcementOf(form);
		if ('errors' in parsed)
			return fail(400, { errors: parsed.errors, values: valuesOf(form, 'guardar') });
		const input = parsed.input;
		let entryId: string;
		try {
			entryId = updateAnnouncement(getComposition().adminAnnouncements, {
				adminId: admin.id,
				id: textOf(form, 'anuncioId'),
				announcement: input
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause, valuesOf(form, 'guardar'));
			throw cause;
		}
		const back = resolve('/admin/anuncios');
		redirect(303, savedRedirect(back, entryId));
	},
	crear: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		const parsed = announcementOf(form);
		if ('errors' in parsed)
			return fail(400, { errors: parsed.errors, values: valuesOf(form, 'crear') });
		const input = parsed.input;
		let entryId: string;
		try {
			({ auditId: entryId } = createAnnouncement(getComposition().adminAnnouncements, {
				adminId: admin.id,
				announcement: input
			}));
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause, valuesOf(form, 'crear'));
			throw cause;
		}
		const back = resolve('/admin/anuncios');
		redirect(303, savedRedirect(back, entryId));
	},
	desactivar: async ({ locals, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		// Motivo de 1 a 500 caracteres (C-55): el error va al campo del anuncio que se quería desactivar.
		const rejected = reasonRejection(textOf(form, 'motivo'), {
			scope: `desactivar:${textOf(form, 'anuncioId')}`
		});
		if (rejected !== null) return rejected;
		let entryId: string | null;
		try {
			entryId = deactivateAnnouncement(getComposition().adminAnnouncements, {
				adminId: admin.id,
				id: textOf(form, 'anuncioId'),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		const back = resolve('/admin/anuncios');
		// Un anuncio que ya estaba inactivo no cambia ni se audita: vuelve sin aviso.
		redirect(303, entryId === null ? back : savedRedirect(back, entryId));
	}
};
