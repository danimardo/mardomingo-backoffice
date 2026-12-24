// Ajustes por app del inicio de sesión por el navegador (spec 003, OA-FR-02, OA-FR-03; research D-10). Viven en
// `apps.settings_overrides` (JSON ya existente, sin migración) y se cambian en el panel de administración de la app.
import { AppTranslations } from '$lib/schemas/common/translations';
import type { Locale } from '$lib/shared/locale';
import { translatedField } from '$lib/shared/translations';
import type { AppsDeps } from './service';
import { readTranslations } from './translations';
import { readAppById, readAppBySlug } from './repository';

/** Camino de retorno por defecto de la app de escritorio. */
export const DEFAULT_BROWSER_LOGIN_PATH = '/callback';

export interface BrowserLoginApp {
	readonly id: string;
	readonly slug: string;
	readonly name: string;
	readonly status: 'active' | 'disabled';
	/** El flujo está activado para la app (por defecto no). */
	readonly enabled: boolean;
	/** Único camino de retorno permitido: empieza por `/`, sin consulta. */
	readonly redirectPath: string;
}

/** La app por su slug con sus ajustes de login por navegador, o `undefined` si no existe. */
export function browserLoginOf(deps: AppsDeps, slug: string): BrowserLoginApp | undefined {
	return viewOf(readAppBySlug(deps.db, deps.logger, slug));
}

/** Lo mismo por el identificador de la app (el de una solicitud de autorización ya creada). */
export function browserLoginByIdOf(
	deps: AppsDeps,
	appId: string,
	locale: Locale = 'es'
): BrowserLoginApp | undefined {
	const app = readAppById(deps.db, deps.logger, appId);
	const view = viewOf(app);
	if (app === undefined || view === undefined) return undefined;
	// El nombre se enseña en la confirmación: en el idioma de la pantalla (ID-FR-021).
	const translations = readTranslations(AppTranslations, app.translations, 'apps', deps.logger);
	return { ...view, name: translatedField(view.name, translations, 'name', locale).text };
}

function viewOf(app: ReturnType<typeof readAppBySlug>): BrowserLoginApp | undefined {
	if (app === undefined) return undefined;
	return {
		id: app.id,
		slug: app.slug,
		name: app.name,
		status: app.status,
		enabled: app.settingsOverrides.browser_login_enabled === true,
		redirectPath: app.settingsOverrides.browser_login_redirect_path ?? DEFAULT_BROWSER_LOGIN_PATH
	};
}
