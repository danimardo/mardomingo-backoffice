// Lectura de las apps para las landings públicas (T346; W01 y W02). Solo toca la tabla `apps`.
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Logger } from '$lib/server/logging/logger';
import { AppTranslations, OperationTranslations } from '$lib/schemas/common/translations';
import type { Locale } from '$lib/shared/locale';
import { translatedField } from '$lib/shared/translations';
import { readTranslations } from './translations';
import type { LandingAppRow } from './presenters';
import { appOperations, apps } from './schema';

const COLUMNS = Object.freeze({
	slug: apps.slug,
	name: apps.name,
	description: apps.description,
	status: apps.status,
	clientTypes: apps.clientTypes,
	links: apps.links,
	supportEmail: apps.supportEmail,
	translations: apps.translations
});

/** Todas las apps, por nombre; el presentador se queda con las activas. */
export function landingRows(db: Pick<Db, 'select'>, logger: Logger): LandingAppRow[] {
	return db
		.select(COLUMNS)
		.from(apps)
		.orderBy(asc(apps.name))
		.all()
		.map((row) => checked(row, logger));
}

function checked(row: LandingAppRow & { translations: unknown }, logger: Logger): LandingAppRow {
	return {
		...row,
		translations: readTranslations(AppTranslations, row.translations, 'apps', logger)
	};
}

/** Una app por su slug, desactivada incluida (la landing la muestra con su aviso). */
export function landingRowBySlug(
	db: Pick<Db, 'select'>,
	logger: Logger,
	slug: string
): LandingAppRow | undefined {
	const row = db.select(COLUMNS).from(apps).where(eq(apps.slug, slug)).get();
	return row === undefined ? undefined : checked(row, logger);
}

export interface PricedOperationRow {
	readonly operationId: string;
	readonly appId: string;
	readonly appName: string;
	readonly key: string;
	readonly name: string;
	/** Solo cuando el texto es de reserva y está en otro idioma que la página (ID-FR-005). */
	readonly appNameLang?: Locale | undefined;
	readonly nameLang?: Locale | undefined;
	readonly kind: 'chat' | 'transcription' | 'image' | 'speech';
	/** Proveedor de una operación de voz; `null` en las demás. */
	readonly speechProvider: 'gemini' | 'openai' | null;
}

/** Operaciones activas de apps activas, por app y por nombre: las que aparecen en los precios orientativos (W03). */
export function activeOperationsForPrices(
	db: Pick<Db, 'select'>,
	logger: Logger,
	locale: Locale = 'es'
): PricedOperationRow[] {
	const rows = db
		.select({
			operationId: appOperations.id,
			appId: apps.id,
			appName: apps.name,
			key: appOperations.key,
			name: appOperations.name,
			kind: appOperations.kind,
			speechConfig: appOperations.speechConfig,
			appTranslations: apps.translations,
			translations: appOperations.translations
		})
		.from(appOperations)
		.innerJoin(apps, eq(apps.id, appOperations.appId))
		.where(and(eq(apps.status, 'active'), eq(appOperations.active, true)))
		.orderBy(asc(apps.name), asc(appOperations.name))
		.all();
	return rows.map(({ speechConfig, appTranslations, translations, ...row }) => {
		const appName = translatedField(
			row.appName,
			readTranslations(AppTranslations, appTranslations, 'apps', logger),
			'name',
			locale
		);
		const name = translatedField(
			row.name,
			readTranslations(OperationTranslations, translations, 'app_operations', logger),
			'name',
			locale
		);
		return {
			...row,
			appName: appName.text,
			name: name.text,
			...(appName.lang === undefined ? {} : { appNameLang: appName.lang }),
			...(name.lang === undefined ? {} : { nameLang: name.lang }),
			speechProvider: speechConfig?.provider ?? null
		};
	});
}
