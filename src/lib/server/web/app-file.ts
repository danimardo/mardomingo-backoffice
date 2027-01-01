// Ayuda de las rutas de importación de apps (spec 005): lee el fichero subido o pegado, convierte el formulario de la vista previa
// en decisiones del administrador y calcula los límites desde los ajustes. Nada de esto es de confianza: la importación revalida.
import type { Composition } from '$lib/server/composition';
import { knownModelIdsOf } from '$lib/server/features/ai';
import {
	DEFAULT_SETTINGS,
	getSetting,
	importApp,
	parseAppFileText,
	planFor,
	planIssuesOf,
	previewImport,
	type AppFile,
	type AppsDeps,
	type FileIssue,
	type ImportLimits,
	type ImportPlan,
	type ImportResult,
	type OperationDecision,
	type RejectReason
} from '$lib/server/features/apps';
import { AppError } from '$lib/server/shared/errors';

export type UploadedText =
	| { readonly ok: true; readonly text: string }
	| { readonly ok: false; readonly reason: 'too_large' | 'empty' };

/**
 * Texto del fichero: el subido (`fichero`) o, si no hay, el pegado (`texto`). El tamaño se comprueba contra `app_import_max_kb`
 * ANTES de leer el contenido; el texto pegado se mide en bytes.
 */
export async function readUploadedText(form: FormData, maxKb: number): Promise<UploadedText> {
	const maxBytes = maxKb * 1024;
	const upload = form.get('fichero');
	if (upload instanceof File && upload.size > 0) {
		if (upload.size > maxBytes) return { ok: false, reason: 'too_large' };
		return { ok: true, text: await upload.text() };
	}
	const pasted = form.get('texto');
	if (typeof pasted === 'string' && pasted.trim() !== '') {
		if (new TextEncoder().encode(pasted).length > maxBytes)
			return { ok: false, reason: 'too_large' };
		return { ok: true, text: pasted };
	}
	return { ok: false, reason: 'empty' };
}

function fieldOf(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value.trim() : '';
}

/** Entero no negativo en texto; vacío es `null` y cualquier otra cosa `NaN` (el plan lo rechaza como importe no válido). */
function integerOf(text: string): number | null {
	if (text === '') return null;
	return /^\d+$/.test(text) ? Number(text) : Number.NaN;
}

function listOf(text: string): string[] {
	return text
		.split(/[\n,]/)
		.map((item) => item.trim())
		.filter((item) => item !== '');
}

/** Decisiones del administrador de cada operación del fichero (`op.<clave>.*`); el plan las valida y solo usa las de las nuevas. */
export function decisionsOf(form: FormData, file: AppFile): Record<string, OperationDecision> {
	const decisions: Record<string, OperationDecision> = {};
	for (const operation of file.operations) {
		const prefix = `op.${operation.key}.`;
		const model = fieldOf(form, `${prefix}modelo`);
		const primary = fieldOf(form, `${prefix}principal`);
		const backup = fieldOf(form, `${prefix}respaldo`);
		decisions[operation.key] = {
			active: form.get(`${prefix}activa`) === 'true',
			model: model === '' ? null : model,
			fallbackModels: listOf(fieldOf(form, `${prefix}respaldos`)),
			maxCostMicro: integerOf(fieldOf(form, `${prefix}tope`)),
			marginPpm: integerOf(fieldOf(form, `${prefix}margen`)),
			estimatedMaxCostMicroUsd: integerOf(fieldOf(form, `${prefix}estimado`)),
			primaryModel: primary === '' ? null : primary,
			backupModel: backup === '' ? null : backup
		};
	}
	return decisions;
}

type NumericImportSetting =
	| 'app_import_max_kb'
	| 'app_import_max_operations'
	| 'app_import_max_operation_cost_micro'
	| 'app_import_max_margin_ppm'
	| 'max_text_chars'
	| 'max_image_mb';

function numberSetting(apps: AppsDeps, key: NumericImportSetting): number {
	const value = getSetting(apps, key);
	return typeof value === 'number' ? value : DEFAULT_SETTINGS[key];
}

/** Tamaño máximo del fichero en KB (`app_import_max_kb`). */
export function importMaxKbOf(apps: AppsDeps): number {
	return numberSetting(apps, 'app_import_max_kb');
}

/** Límites de la importación: los cuatro ajustes `app_import_*` y los topes globales de entrada (`max_text_chars`, `max_image_mb`). */
export function importLimitsOf(apps: AppsDeps): ImportLimits {
	return {
		maxOperations: numberSetting(apps, 'app_import_max_operations'),
		maxOperationCostMicro: numberSetting(apps, 'app_import_max_operation_cost_micro'),
		maxMarginPpm: numberSetting(apps, 'app_import_max_margin_ppm'),
		maxTextChars: numberSetting(apps, 'max_text_chars'),
		maxImageMb: numberSetting(apps, 'max_image_mb')
	};
}

/** Lo que la página necesita para pintar la vista previa y reenviarla al confirmar. */
export interface ImportView {
	/** Fichero normalizado (JSON) que viaja en el campo oculto `documento`; se revalida entero al confirmar. */
	readonly documento: string;
	readonly plan: ImportPlan;
	/** Motivo que el administrador llevaba escrito (se conserva si hay que volver a la vista previa). */
	readonly motivo: string;
}

export type ImportRejection = RejectReason | 'too_large' | 'too_many_operations' | 'empty';

export type ImportOutcome =
	| {
			readonly kind: 'rejected';
			readonly reason: ImportRejection;
			readonly issues: readonly FileIssue[];
	  }
	| {
			readonly kind: 'preview';
			readonly view: ImportView;
			readonly formError: 'reason' | 'import' | 'nothing_to_add' | null;
	  }
	| { readonly kind: 'done'; readonly result: ImportResult };

type ImportComposition = Pick<Composition, 'db' | 'apps'>;

function rejected(composition: ImportComposition, reason: ImportRejection): ImportOutcome {
	// `empty` no es un rechazo del fichero (no hay fichero): no se registra.
	if (reason !== 'empty') composition.apps.logger.emit('apps.import.rejected', { reason });
	return { kind: 'rejected', reason, issues: [{ path: '', code: reason }] };
}

/**
 * Acción `previsualizar`: lee el fichero subido o pegado, lo valida y devuelve lo que se añadiría. No escribe nada. Los problemas
 * de dinero y de modelos no rechazan el fichero: aparecen en la vista previa para que el administrador los corrija.
 */
export async function previewImportForm(
	composition: ImportComposition,
	form: FormData
): Promise<ImportOutcome> {
	const upload = await readUploadedText(form, importMaxKbOf(composition.apps));
	if (!upload.ok) return rejected(composition, upload.reason);
	const parsed = parseAppFileText(upload.text);
	if (!parsed.ok) {
		composition.apps.logger.emit('apps.import.rejected', { reason: parsed.reason });
		return { kind: 'rejected', reason: parsed.reason, issues: parsed.issues };
	}
	const limits = importLimitsOf(composition.apps);
	if (parsed.file.operations.length > limits.maxOperations)
		return rejected(composition, 'too_many_operations');
	const plan = previewImport(composition.apps, {
		file: parsed.file,
		limits,
		knownModels: knownModelIdsOf(composition)
	});
	return {
		kind: 'preview',
		view: { documento: JSON.stringify(parsed.file), plan, motivo: '' },
		formError: null
	};
}

function rejectionOf(issues: readonly FileIssue[]): 'model_unknown' | 'ceiling' | 'invalid' {
	const models = ['model_unknown', 'model_not_speech'];
	if (issues.some((issue) => models.includes(issue.code))) return 'model_unknown';
	const ceilings = ['cost_above_max', 'margin_above_max', 'limit_above_global'];
	if (issues.some((issue) => ceilings.includes(issue.code))) return 'ceiling';
	return 'invalid';
}

/**
 * Acción `confirmar`: nada de lo que llega se da por bueno. Vuelve a leer el fichero normalizado del campo oculto, lo valida entero
 * y aplica las decisiones del administrador; si algo falla, devuelve la vista previa con sus valores y el error, sin escribir.
 */
export function confirmImport(
	composition: ImportComposition,
	adminId: string,
	form: FormData
): ImportOutcome {
	const documento = form.get('documento');
	const parsed = parseAppFileText(typeof documento === 'string' ? documento : '');
	if (!parsed.ok) return rejected(composition, parsed.reason);
	const motivo = form.get('motivo');
	const reason = typeof motivo === 'string' ? motivo : '';
	const input = {
		file: parsed.file,
		decisions: decisionsOf(form, parsed.file),
		limits: importLimitsOf(composition.apps),
		knownModels: knownModelIdsOf(composition)
	};
	try {
		return { kind: 'done', result: importApp(composition.apps, adminId, { ...input, reason }) };
	} catch (cause) {
		if (!(cause instanceof AppError) || cause.code !== 'VALIDATION_ERROR') throw cause;
		const plan = planFor(composition.apps, input);
		const view = { documento: JSON.stringify(parsed.file), plan, motivo: reason };
		if (cause.details.field === 'reason') return { kind: 'preview', view, formError: 'reason' };
		if (cause.details.nothingToAdd === true)
			return { kind: 'preview', view, formError: 'nothing_to_add' };
		composition.apps.logger.emit('apps.import.rejected', {
			reason: rejectionOf(planIssuesOf(plan))
		});
		return { kind: 'preview', view, formError: 'import' };
	}
}
