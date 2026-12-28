// W40 · `/admin/apps/[slug]` (contracts/web-routes.md W40; BE-FR-61 CA3; T310). Ficha de una app y sus sobrescrituras de límites. Cada
// valor debe ser igual o menor que su global, lo valida `updateAppOverrides`, y la auditoría va en la misma transacción. Exige
// motivo y confirmación. Requiere rol de administrador. Pendiente: enlaces, orígenes, mantenimiento, versiones y operaciones.
// Si el esquema de sincronización vigente ya no admite alguna categoría de los predeterminados, lo avisa (C-45): `apps` no
// puede revalidarlos (son de `sync`), y la siembra las omite. Cada cambio vuelve con `?aviso=saved&auditoria=<id>` y la ficha
// enlaza con esa entrada (UX-13; C-54).
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import {
	appDetailsForAdmin,
	appForAdmin,
	appTranslationsOf,
	updateAppTranslations,
	createOperation,
	operationsOfApp,
	setAppMaintenance,
	updateAppDetails,
	updateAppVersions,
	updateAppOverrides
} from '$lib/server/features/apps';
import { staleDefaultCategories } from '$lib/server/features/sync';
import { isConfirmed, savedEntryOf, savedRedirect } from '$lib/server/forms/confirmation';
import { reasonRejection } from '$lib/server/forms/reason';
import { AppError } from '$lib/server/shared/errors';
import { failureOf } from '$lib/server/web/actions';
import { submitTranslations } from '$lib/server/web/translations-form';
import { APP_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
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

export const load: PageServerLoad = ({ locals, params, setHeaders, url }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const composition = getComposition();
	const app = appForAdmin(composition.apps, params.slug);
	if (app === null) error(404);
	const details = appDetailsForAdmin({ db: composition.db }, params.slug);
	if (details === null) error(404);
	return {
		app,
		operations: operationsOfApp({ db: composition.db }, app.id),
		saved: savedEntryOf(url),
		translations: appTranslationsOf(composition.apps, app.id),
		details: {
			name: details.name,
			description: details.description,
			supportEmail: details.supportEmail ?? '',
			postVerifyText: details.postVerifyText ?? '',
			links: JSON.stringify(details.links, null, 2),
			allowedOrigins: JSON.stringify(details.allowedOrigins, null, 2),
			syncSchema: JSON.stringify(details.syncSchema, null, 2)
		},
		staleDefaults: staleDefaultCategories(composition.sync, app.id),
		browserLogin: {
			enabled: details.settingsOverrides.browser_login_enabled === true,
			redirectPath: details.settingsOverrides.browser_login_redirect_path ?? ''
		},
		versions: {
			minAppVersion: details.minAppVersion ?? '',
			recommendedAppVersion: details.recommendedAppVersion ?? '',
			enforceVersion: details.enforceVersion
		}
	};
};

/** Mantenimiento de la app como valor de formulario: `active` llega como texto y el mensaje se recorta en el servicio. */
function maintenanceOf(form: FormData) {
	return { active: textOf(form, 'activo') === 'true', message: textOf(form, 'mensaje') };
}

/** Un campo JSON del formulario; si no es JSON válido se devuelve el texto y el servicio lo rechaza con su validación. */
function jsonField(form: FormData, key: string): unknown {
	const text = textOf(form, key);
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

const KINDS = Object.freeze(['chat', 'transcription', 'image', 'speech'] as const);

/** Tipo de operación del formulario; uno que no existe se rechaza antes de llegar al servicio. */
function kindOf(value: string): (typeof KINDS)[number] | null {
	return KINDS.find((kind) => kind === value) ?? null;
}

export const actions: Actions = {
	guardarTraducciones: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		const result = submitTranslations(await request.formData(), {
			scope: 'traducciones',
			fields: Object.keys(APP_TRANSLATION_LIMITS),
			save: (translations, reason) =>
				updateAppTranslations(composition.apps, {
					actorId: admin.id,
					id: app.id,
					translations,
					reason
				})
		});
		if (result.kind === 'failure') return result.failure;
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, result.entryId));
	},
	guardarVersiones: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'guardarVersiones' });
		if (rejected !== null) return rejected;
		let entryId: string;
		try {
			entryId = updateAppVersions(composition.apps, {
				actorId: admin.id,
				appId: app.id,
				minAppVersion: textOf(form, 'versionMinima'),
				recommendedAppVersion: textOf(form, 'versionRecomendada'),
				enforceVersion: textOf(form, 'exigirVersion') === 'true',
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, entryId));
	},
	crearOperacion: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		// Motivo de 1 a 500 caracteres (C-55, C-57), con el error junto al campo de su formulario; el servicio lo audita.
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'crearOperacion' });
		if (rejected !== null) return rejected;
		const kind = kindOf(textOf(form, 'tipo'));
		if (kind === null) return fail(400, { errors: { tipo: 'validation_invalid' } });
		const model = textOf(form, 'modelo');
		const group = textOf(form, 'grupo');
		const speechText = textOf(form, 'configuracionVoz');
		let entryId: string;
		try {
			({ entryId } = createOperation(composition.apps, admin.id, app.id, {
				key: textOf(form, 'clave'),
				name: textOf(form, 'nombre'),
				kind,
				model: model === '' ? null : model,
				groupLabel: group === '' ? null : group,
				timeoutMs: Number(textOf(form, 'tiempoMs')),
				maxCostMicro: Number(textOf(form, 'costeMaximoMicro')),
				capabilities: jsonField(form, 'capacidades'),
				// Solo las operaciones de voz llevan configuración (spec 002, ADR 0012): proveedor y capacidades por petición.
				speechConfig: speechText === '' ? null : jsonField(form, 'configuracionVoz'),
				active: false,
				reason: textOf(form, 'motivo')
			}));
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, entryId));
	},
	guardarApp: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		// Motivo de 1 a 500 caracteres (C-55), con el error junto al campo de su formulario.
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'guardarApp' });
		if (rejected !== null) return rejected;
		const support = textOf(form, 'soporte');
		const postVerify = textOf(form, 'textoPostVerificacion');
		let entryId: string;
		try {
			entryId = updateAppDetails(composition.apps, {
				actorId: admin.id,
				appId: app.id,
				name: textOf(form, 'nombre'),
				description: textOf(form, 'descripcion'),
				supportEmail: support === '' ? null : support,
				postVerifyText: postVerify === '' ? null : postVerify,
				links: jsonField(form, 'enlaces'),
				allowedOrigins: jsonField(form, 'origenes'),
				syncSchema: jsonField(form, 'esquemaSincronizacion'),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, entryId));
	},
	previsualizarMantenimiento: async ({ locals, params, request }) => {
		adminOrThrow(locals);
		const form = await request.formData();
		const app = appForAdmin(getComposition().apps, params.slug);
		if (app === null) error(404);
		const next = maintenanceOf(form);
		return {
			maintenancePreview: {
				before: { active: app.maintenanceActive, message: app.maintenanceMessage },
				after: next
			}
		};
	},
	guardarMantenimiento: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		const next = maintenanceOf(form);
		// El campo del motivo vive dentro de la vista previa: el rechazo la vuelve a mostrar con lo que se iba a aplicar.
		const rejected = reasonRejection(textOf(form, 'motivo'), {
			scope: 'guardarMantenimiento',
			extra: {
				maintenancePreview: {
					before: { active: app.maintenanceActive, message: app.maintenanceMessage },
					after: next
				}
			}
		});
		if (rejected !== null) return rejected;
		let entryId: string;
		try {
			entryId = setAppMaintenance(composition.apps, {
				actorId: admin.id,
				appId: app.id,
				active: next.active,
				message: next.message,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, entryId));
	},
	// Inicio de sesión por navegador (spec 003, OA-FR-02/03): activa o desactiva el flujo de la app y fija su camino de retorno.
	// Completa las sobrescrituras guardadas sin tocar las demás y deja la misma auditoría que el resto de cambios.
	guardarLoginNavegador: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		const details = appDetailsForAdmin({ db: composition.db }, params.slug);
		if (details === null) error(404);
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'guardarLoginNavegador' });
		if (rejected !== null) return rejected;
		const others = { ...details.settingsOverrides };
		delete others.browser_login_enabled;
		delete others.browser_login_redirect_path;
		const path = textOf(form, 'camino').trim();
		const overrides = {
			...others,
			browser_login_enabled: textOf(form, 'activo') === 'true',
			...(path === '' ? {} : { browser_login_redirect_path: path })
		};
		let entryId: string;
		try {
			entryId = updateAppOverrides(composition.apps, {
				actorId: admin.id,
				appId: app.id,
				overrides,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) {
				return cause.code === 'VALIDATION_ERROR'
					? fail(400, { errors: { camino: 'validation_invalid' } })
					: failureOf(cause);
			}
			throw cause;
		}
		redirect(303, savedRedirect(`/admin/apps/${encodeURIComponent(params.slug)}`, entryId));
	},
	guardarSobrescrituras: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = appForAdmin(composition.apps, params.slug);
		if (app === null) error(404);
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'guardarSobrescrituras' });
		if (rejected !== null) return rejected;
		let overrides: unknown;
		try {
			overrides = JSON.parse(textOf(form, 'sobrescrituras'));
		} catch {
			return fail(400, { errors: { sobrescrituras: 'validation_invalid' } });
		}
		let entryId: string;
		try {
			entryId = updateAppOverrides(composition.apps, {
				actorId: admin.id,
				appId: app.id,
				overrides,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		const back = `/admin/apps/${encodeURIComponent(params.slug)}`;
		redirect(303, savedRedirect(back, entryId));
	}
};
