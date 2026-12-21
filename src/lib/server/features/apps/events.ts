// Catálogo de eventos de la funcionalidad `apps` (contracts/log-events.md 1.1): prefijo `apps`. Los campos nunca
// llevan valores de configuración ni contenido de plantillas, solo nombres de clave y de tabla.
import type { LogEventMeta } from '$lib/server/logging/events';

export interface AppsLogFields {
	'apps.settings.updated': { key: string; scope: 'global' | 'app' };
	'apps.settings.rejected': {
		key: string;
		scope: 'global' | 'app';
		reason: 'validation' | 'ceiling' | 'hold_ttl';
	};
	'apps.app.rejected': { reason: 'unknown_app' | 'app_disabled'; errorCode: string };
	'apps.config.corrupt': { table: string; field: string };
	'apps.settings.unknown_key': { key: string };
	'apps.template.versioned': { version: number };
	'apps.announcement.created': Record<string, never>;
	'apps.announcement.deactivated': Record<string, never>;
	'apps.announcement.updated': Record<string, never>;
	'apps.operation.activated': Record<string, never>;
	'apps.operation.deactivated': Record<string, never>;
	'apps.operation.updated': Record<string, never>;
	'apps.operation.activation_rejected': {
		reason: 'no_model' | 'model_unknown' | 'model_incapable' | 'no_price';
	};
	// Importación y exportación de apps por fichero (spec 005, IM-FR-26): solo códigos y recuentos, nunca el fichero.
	'apps.import.previewed': { appSlug: string; operations: number; newOperations: number };
	'apps.import.rejected': {
		reason:
			| 'invalid_json'
			| 'unknown_field'
			| 'too_large'
			| 'too_many_operations'
			| 'format_version'
			| 'duplicate_key'
			| 'model_unknown'
			| 'ceiling'
			| 'mode_unsupported'
			| 'invalid';
	};
	'apps.import.confirmed': { appSlug: string; created: boolean; added: number };
	'apps.export.downloaded': { appSlug: string; operations: number };
}

export const APPS_LOG_EVENTS = Object.freeze({
	'apps.announcement.created': { level: 'info', msg: 'Anuncio creado' },
	'apps.announcement.deactivated': { level: 'info', msg: 'Anuncio desactivado' },
	'apps.announcement.updated': { level: 'info', msg: 'Anuncio editado' },
	'apps.operation.activated': { level: 'info', msg: 'Operación de IA activada' },
	'apps.operation.deactivated': { level: 'info', msg: 'Operación de IA desactivada' },
	'apps.operation.updated': { level: 'info', msg: 'Parámetros de operación de IA actualizados' },
	'apps.operation.activation_rejected': {
		level: 'info',
		msg: 'Activación de operación de IA rechazada por la comprobación del modelo'
	},
	'apps.settings.updated': { level: 'info', msg: 'Parámetro de configuración actualizado' },
	'apps.settings.rejected': {
		level: 'info',
		msg: 'Cambio de configuración rechazado por validación'
	},
	'apps.app.rejected': { level: 'info', msg: 'Petición rechazada por la app de X-App-Id' },
	'apps.config.corrupt': { level: 'error', msg: 'Columna de configuración no válida al leer' },
	'apps.settings.unknown_key': {
		level: 'warn',
		msg: 'Parámetro global desconocido omitido al leer'
	},
	'apps.template.versioned': { level: 'info', msg: 'Nueva versión de plantilla publicada' },
	'apps.import.previewed': { level: 'info', msg: 'Vista previa de importación de app generada' },
	'apps.import.rejected': { level: 'info', msg: 'Fichero de importación de app rechazado' },
	'apps.import.confirmed': { level: 'info', msg: 'Importación de app confirmada' },
	'apps.export.downloaded': { level: 'info', msg: 'Fichero de app exportado' }
} as const satisfies Record<keyof AppsLogFields, LogEventMeta>);
