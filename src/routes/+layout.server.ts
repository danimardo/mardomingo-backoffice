// Datos del layout raíz (contracts/web-routes.md 1.9): apariencia, nivel de log del navegador y variables públicas.
// Es el único layout con datos; el panel y la administración lo amplían en sus lotes.
import { getComposition } from '$lib/server/composition.cache';
import { accessFor } from '$lib/server/features/accounts';
import { supportEmail } from '$lib/server/features/apps';
import { enabledLocales } from '$lib/server/web/locale';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	const { config, apps } = getComposition();
	const enabled = enabledLocales();
	// Con más de un idioma, la administración y las direcciones con prefijo cambian de idioma al navegar: leer la ruta
	// hace que este `load` se repita. Con uno solo no hace falta pedirlo de nuevo en cada navegación.
	if (enabled.length > 1) void url.pathname.startsWith('/');
	return {
		locale: locals.locale,
		formatTag: locals.formatTag,
		enabledLocales: enabled,
		appearance: locals.appearance,
		clientLogLevel: config.CLIENT_LOG_LEVEL,
		publicWebUrl: config.PUBLIC_WEB_URL,
		supportEmail: supportEmail(apps),
		// El marco muestra «Entrar» o el menú de cuenta; la administración solo a quien pasa su guarda.
		account: {
			signedIn: locals.user !== null,
			isAdmin: accessFor(locals.user, 'admin').kind === 'allow'
		}
	};
};
