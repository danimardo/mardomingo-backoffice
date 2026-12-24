// Anuncios del panel (T260; BE-FR-85/CA1). La tabla es de `apps`: aquí se lee, no en `notifications`, para respetar la dueña de la
// tabla. Solo activos y vigentes; sin filtrar por versión (aclaración 2026-10-10): global o de una app de la lista de la cuenta.
import { and, desc, eq, gt, isNull, lte, or, inArray } from 'drizzle-orm';
import type { Db } from '$lib/server/db/client';
import type { Logger } from '$lib/server/logging/logger';
import { AnnouncementTranslations, AppTranslations } from '$lib/schemas/common/translations';
import type { Locale } from '$lib/shared/locale';
import { translatedField } from '$lib/shared/translations';
import type { EpochMs } from '$lib/shared/time';
import { announcements, apps } from './schema';
import { readTranslations } from './translations';

export interface PanelAnnouncement {
	readonly id: string;
	readonly level: 'info' | 'warning' | 'critical';
	readonly message: string;
	readonly link: string | null;
	readonly appName: string | null;
	/** Solo cuando el texto es de reserva y está en otro idioma que la página (ID-FR-005). */
	readonly messageLang?: Locale | undefined;
	readonly appNameLang?: Locale | undefined;
}

export function announcementsForPanel(
	deps: { readonly db: Db; readonly logger: Logger },
	appIds: readonly string[],
	now: EpochMs,
	locale: Locale = 'es'
): PanelAnnouncement[] {
	const scope =
		appIds.length === 0
			? isNull(announcements.appId)
			: or(isNull(announcements.appId), inArray(announcements.appId, [...appIds]));
	const rows = deps.db
		.select({
			id: announcements.id,
			level: announcements.level,
			message: announcements.message,
			link: announcements.link,
			appId: announcements.appId,
			translations: announcements.translations
		})
		.from(announcements)
		.where(
			and(
				eq(announcements.active, true),
				lte(announcements.startsAt, now),
				or(isNull(announcements.endsAt), gt(announcements.endsAt, now)),
				scope
			)
		)
		.orderBy(desc(announcements.startsAt), desc(announcements.id))
		.all();
	const rowAppIds = rows.flatMap((row) => (row.appId === null ? [] : [row.appId]));
	const names = new Map(
		rowAppIds.length === 0
			? []
			: deps.db
					.select({ id: apps.id, name: apps.name, translations: apps.translations })
					.from(apps)
					.where(inArray(apps.id, [...rowAppIds]))
					.all()
					.map((row) => {
						const translations = readTranslations(
							AppTranslations,
							row.translations,
							'apps',
							deps.logger
						);
						return [row.id, translatedField(row.name, translations, 'name', locale)] as const;
					})
	);
	return rows.map((row) => {
		const message = translatedField(
			row.message,
			readTranslations(AnnouncementTranslations, row.translations, 'announcements', deps.logger),
			'message',
			locale
		);
		const appName = row.appId === null ? undefined : names.get(row.appId);
		return {
			id: row.id,
			level: row.level,
			message: message.text,
			link: row.link,
			appName: appName?.text ?? null,
			...(message.lang === undefined ? {} : { messageLang: message.lang }),
			...(appName?.lang === undefined ? {} : { appNameLang: appName.lang })
		};
	});
}
