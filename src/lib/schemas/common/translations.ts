// Esquemas de la columna `translations` de cada tabla (data-model.md de la spec 007): estrictos, sin textos vacíos y con el mismo
// límite de longitud que el español. Los usan el servidor, para escribir y leer, y los formularios del panel.
import { z } from 'zod';

export const APP_TRANSLATION_LIMITS = Object.freeze({
	name: 100,
	description: 500,
	postVerifyText: 500,
	maintenanceMessage: 500
});
export const OPERATION_TRANSLATION_LIMITS = Object.freeze({ name: 100, groupLabel: 100 });
export const ANNOUNCEMENT_TRANSLATION_LIMITS = Object.freeze({ message: 500 });
export const PACK_TRANSLATION_LIMITS = Object.freeze({ name: 100 });

const text = (max: number) => z.string().trim().min(1).max(max).optional();

function byLocale<S extends z.ZodRawShape>(fields: S) {
	const texts = z.strictObject(fields).optional();
	return z.strictObject({ en: texts, fr: texts, de: texts, it: texts, pt: texts, hi: texts });
}

export const AppTranslations = byLocale({
	name: text(APP_TRANSLATION_LIMITS.name),
	description: text(APP_TRANSLATION_LIMITS.description),
	postVerifyText: text(APP_TRANSLATION_LIMITS.postVerifyText),
	maintenanceMessage: text(APP_TRANSLATION_LIMITS.maintenanceMessage)
});
export type AppTranslations = z.infer<typeof AppTranslations>;

export const OperationTranslations = byLocale({
	name: text(OPERATION_TRANSLATION_LIMITS.name),
	groupLabel: text(OPERATION_TRANSLATION_LIMITS.groupLabel)
});
export type OperationTranslations = z.infer<typeof OperationTranslations>;

export const AnnouncementTranslations = byLocale({
	message: text(ANNOUNCEMENT_TRANSLATION_LIMITS.message)
});
export type AnnouncementTranslations = z.infer<typeof AnnouncementTranslations>;

export const PackTranslations = byLocale({ name: text(PACK_TRANSLATION_LIMITS.name) });
export type PackTranslations = z.infer<typeof PackTranslations>;
