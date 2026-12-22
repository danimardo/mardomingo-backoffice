// Eventos de la importación y exportación de apps (spec 005, IM-FR-26): registrados y sin campos de contenido.
import { describe, expect, it } from 'vitest';
import { LOG_EVENTS } from '$lib/server/logging/events';
import { APPS_LOG_EVENTS, type AppsLogFields } from './events';

const IMPORT_EVENTS = [
	'apps.import.previewed',
	'apps.import.rejected',
	'apps.import.confirmed',
	'apps.export.downloaded'
] as const;

describe('eventos de importación y exportación de apps (spec 005)', () => {
	it.each(IMPORT_EVENTS)('%s está en el catálogo de apps y en el del servidor', (code) => {
		expect(APPS_LOG_EVENTS[code].msg.length).toBeGreaterThan(0);
		expect(LOG_EVENTS[code]).toEqual(APPS_LOG_EVENTS[code]);
	});

	it('los campos de cada evento son solo códigos y recuentos, nunca contenido del fichero', () => {
		// Comprobación de tipos: si alguien añade un campo de texto libre, este objeto deja de compilar.
		const rejected: AppsLogFields['apps.import.rejected'] = { reason: 'invalid_json' };
		const previewed: AppsLogFields['apps.import.previewed'] = {
			appSlug: 'secretario',
			operations: 13,
			newOperations: 2
		};
		const confirmed: AppsLogFields['apps.import.confirmed'] = {
			appSlug: 'secretario',
			created: false,
			added: 2
		};
		const exported: AppsLogFields['apps.export.downloaded'] = {
			appSlug: 'secretario',
			operations: 13
		};
		for (const fields of [rejected, previewed, confirmed, exported]) {
			for (const value of Object.values(fields)) {
				expect(['string', 'number', 'boolean']).toContain(typeof value);
			}
		}
	});
});
