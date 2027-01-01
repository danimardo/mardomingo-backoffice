// W41 · `/admin/apps/[slug]/operaciones/[key]` (contracts/web-routes.md W41; BE-FR-77, BE-FR-78; T311). Ficha de una operación de IA y
// su activación. La comprobación del modelo la hace `ai` contra el catálogo guardado; `apps` solo aplica el resultado y audita. Requiere
// rol de administrador, confirmación y motivo: activar, desactivar, guardar los parámetros y aplicarlos al grupo devuelven el motivo
// vacío o de más de 500 caracteres como error en su campo (`scope` dice de qué formulario es; C-52, C-55). Cada cambio vuelve con `?aviso=saved&auditoria=<id>` y la
// ficha enlaza con esa entrada (UX-13; C-54); al aplicar al grupo, con la entrada de esta operación.
import { error, fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import {
	activateOperation,
	createTemplateVersion,
	deactivateOperation,
	findActiveAppBySlug,
	acceptsModelChange,
	acceptsReasoningEffort,
	REASONING_EFFORTS,
	updateOperationMargin,
	updateOperationModel,
	updateOperationReasoning,
	updateOperationSettings,
	operationsInGroup,
	operationForAdmin,
	operationTranslationsOf,
	updateOperationTranslations
} from '$lib/server/features/apps';
import { checkOperationActivatable } from '$lib/server/features/ai';
import { isConfirmed, savedEntryOf, savedRedirect } from '$lib/server/forms/confirmation';
import { reasonRejection } from '$lib/server/forms/reason';
import { AppError } from '$lib/server/shared/errors';
import { failureOf } from '$lib/server/web/actions';
import { submitTranslations } from '$lib/server/web/translations-form';
import { OPERATION_TRANSLATION_LIMITS } from '$lib/schemas/common/translations';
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

/** Formulario con motivo de la ficha: el error del motivo vacío se pinta en el campo de ese formulario. */
type ReasonScope =
	'activar' | 'desactivar' | 'operacion' | 'grupo' | 'margen' | 'razonamiento' | 'modelo';

/** Error de negocio de una acción con motivo: el motivo vacío va a su campo (C-52, como en W42 y W43); el resto, al aviso. */
function reasonFailure(cause: AppError, scope: ReasonScope) {
	if (cause.code === 'VALIDATION_ERROR' && cause.details.field === 'reason') {
		return fail(400, { errors: { motivo: 'validation_required' }, scope });
	}
	return failureOf(cause);
}

function settingsOf(form: FormData) {
	const tokens = textOf(form, 'tokensSalida');
	return {
		timeoutMs: Number(textOf(form, 'tiempoMs')),
		maxOutputTokens: tokens === '' ? null : Number(tokens),
		temperatureMilli: Number(textOf(form, 'temperaturaMilli')),
		maxCostMicro: Number(textOf(form, 'costeMaximoMicro'))
	};
}

/** Multiplicador escrito («1,5» o «1.5») en partes por millón; vacío usa el global y lo ilegible se rechaza al validar. */
function marginPpmOf(value: string): number | null {
	const text = value.trim().replace(',', '.');
	if (text === '') return null;
	return /^\d{1,2}(\.\d{1,6})?$/.test(text) ? Math.round(Number(text) * 1_000_000) : Number.NaN;
}

export const load: PageServerLoad = ({ locals, params, setHeaders, url }) => {
	adminOrThrow(locals);
	setHeaders({ 'cache-control': 'private, no-store' });
	const composition = getComposition();
	const app = findActiveAppBySlug(composition.apps, params.slug);
	if (app === undefined) error(404);
	const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
	if (operation === null) error(404);
	const check = checkOperationActivatable(
		{ db: composition.db },
		{
			kind: operation.kind,
			model: operation.model,
			capabilities: operation.capabilities,
			estimatedMaxCostMicroUsd: operation.estimatedMaxCostMicroUsd
		}
	);
	return {
		saved: savedEntryOf(url),
		translations: operationTranslationsOf(composition.apps, operation.id),
		app: { name: app.name, slug: params.slug },
		operation: {
			key: operation.key,
			kind: operation.kind,
			mode: operation.mode,
			groupLabel: operation.groupLabel,
			model: operation.model,
			active: operation.active,
			timeoutMs: operation.timeoutMs,
			maxOutputTokens: operation.maxOutputTokens,
			temperatureMilli: operation.temperatureMilli,
			reasoningEffort: operation.reasoningEffort ?? '',
			maxCostMicro: operation.maxCostMicro,
			margin:
				operation.marginOverridePpm === null
					? ''
					: String(operation.marginOverridePpm / 1_000_000).replace('.', ',')
		},
		modelEditable: acceptsModelChange(operation.kind),
		reasoningEfforts: acceptsReasoningEffort(operation.kind) ? REASONING_EFFORTS : null,
		activatable: check.ok,
		rejection: check.ok ? null : check.reason
	};
};

export const actions: Actions = {
	guardarTraducciones: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		const result = submitTranslations(await request.formData(), {
			scope: 'traducciones',
			fields: Object.keys(OPERATION_TRANSLATION_LIMITS),
			save: (translations, reason) =>
				updateOperationTranslations(composition.apps, {
					actorId: admin.id,
					id: operation.id,
					translations,
					reason
				})
		});
		if (result.kind === 'failure') return result.failure;
		const back = resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`);
		redirect(303, savedRedirect(back, result.entryId));
	},
	activar: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		// Motivo de 1 a 500 caracteres (C-55): el error va al campo del formulario que falló.
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'activar' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		const check = checkOperationActivatable(
			{ db: composition.db },
			{
				kind: operation.kind,
				model: operation.model,
				capabilities: operation.capabilities,
				estimatedMaxCostMicroUsd: operation.estimatedMaxCostMicroUsd
			}
		);
		let entryId: string;
		try {
			entryId = activateOperation(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				check,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return reasonFailure(cause, 'activar');
			throw cause;
		}
		redirect(
			303,
			savedRedirect(resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`), entryId)
		);
	},
	desactivar: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		// Desactivar exige motivo (D09 = R08; FR-094; C-55): sin texto o con más de 500 caracteres no se toca nada.
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'desactivar' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		let entryId: string;
		try {
			entryId = deactivateOperation(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause);
			throw cause;
		}
		redirect(
			303,
			savedRedirect(resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`), entryId)
		);
	},
	guardarPlantilla: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		const written = textOf(form, 'plantilla');
		let body: unknown;
		try {
			body = JSON.parse(written);
		} catch {
			return fail(400, {
				errors: { plantilla: 'validation_invalid' },
				values: { plantilla: written }
			});
		}
		let entryId: string;
		try {
			({ entryId } = createTemplateVersion(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				body
			}));
		} catch (cause) {
			if (cause instanceof AppError) return failureOf(cause, { plantilla: written });
			throw cause;
		}
		redirect(
			303,
			savedRedirect(resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`), entryId)
		);
	},
	guardarOperacion: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'operacion' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		let entryId: string;
		try {
			entryId = updateOperationSettings(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				settings: settingsOf(form),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return reasonFailure(cause, 'operacion');
			throw cause;
		}
		redirect(
			303,
			savedRedirect(resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`), entryId)
		);
	},
	guardarMargen: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'margen' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		let entryId: string;
		try {
			entryId = updateOperationMargin(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				marginPpm: marginPpmOf(textOf(form, 'margen')),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return reasonFailure(cause, 'margen');
			throw cause;
		}
		const back = resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`);
		redirect(303, savedRedirect(back, entryId));
	},
	guardarModelo: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'modelo' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		const model = textOf(form, 'modelo').trim();
		let entryId: string;
		try {
			entryId = updateOperationModel(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				model,
				check: checkOperationActivatable(
					{ db: composition.db },
					{
						kind: operation.kind,
						model,
						capabilities: operation.capabilities,
						estimatedMaxCostMicroUsd: operation.estimatedMaxCostMicroUsd
					}
				),
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (!(cause instanceof AppError)) throw cause;
			// El modelo rechazado se queda escrito, con su motivo en el campo y sin perder el motivo del cambio.
			if (cause.code === 'VALIDATION_ERROR' && cause.details.field === 'model') {
				return fail(400, {
					errors: { modelo: String(cause.details.reason) },
					values: { modelo: model, motivo: textOf(form, 'motivo') },
					scope: 'modelo' as const
				});
			}
			return reasonFailure(cause, 'modelo');
		}
		const back = resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`);
		redirect(303, savedRedirect(back, entryId));
	},
	guardarRazonamiento: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'razonamiento' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		const effort = textOf(form, 'razonamiento');
		let entryId: string;
		try {
			entryId = updateOperationReasoning(composition.apps, {
				actorId: admin.id,
				operationId: operation.id,
				effort: effort === '' ? null : effort,
				reason: textOf(form, 'motivo')
			});
		} catch (cause) {
			if (cause instanceof AppError) return reasonFailure(cause, 'razonamiento');
			throw cause;
		}
		const back = resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`);
		redirect(303, savedRedirect(back, entryId));
	},
	previsualizarGrupo: async ({ locals, params, request }) => {
		adminOrThrow(locals);
		const form = await request.formData();
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		if (operation.groupLabel === null) return fail(400, { formError: 'VALIDATION_ERROR' });
		const members = operationsInGroup({ db: composition.db }, app.id, operation.groupLabel);
		return {
			groupPreview: {
				groupLabel: operation.groupLabel,
				keys: members.map((m) => m.key),
				settings: settingsOf(form)
			}
		};
	},
	aplicarAlGrupo: async ({ locals, params, request }) => {
		const admin = adminOrThrow(locals);
		const form = await request.formData();
		if (!isConfirmed(form)) return fail(400, { formError: 'VALIDATION_ERROR' });
		const rejected = reasonRejection(textOf(form, 'motivo'), { scope: 'grupo' });
		if (rejected !== null) return rejected;
		const composition = getComposition();
		const app = findActiveAppBySlug(composition.apps, params.slug);
		if (app === undefined) error(404);
		const operation = operationForAdmin({ db: composition.db }, app.id, params.key);
		if (operation === null) error(404);
		if (operation.groupLabel === null) return fail(400, { formError: 'VALIDATION_ERROR' });
		const members = operationsInGroup({ db: composition.db }, app.id, operation.groupLabel);
		// Sin motivo, la primera llamada lanza antes de escribir: ningún miembro del grupo cambia. El aviso enlaza con la entrada de
		// esta operación (cada miembro tiene la suya).
		let entryId: string | null = null;
		try {
			for (const member of members) {
				const memberEntryId = updateOperationSettings(composition.apps, {
					actorId: admin.id,
					operationId: member.id,
					settings: settingsOf(form),
					reason: textOf(form, 'motivo')
				});
				if (member.id === operation.id || entryId === null) entryId = memberEntryId;
			}
		} catch (cause) {
			if (cause instanceof AppError) return reasonFailure(cause, 'grupo');
			throw cause;
		}
		const back = resolve(`/admin/apps/${params.slug}/operaciones/${params.key}`);
		redirect(303, entryId === null ? back : savedRedirect(back, entryId));
	}
};
