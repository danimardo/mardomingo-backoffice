// Navegación de administración (RD-FR-15, D2): el estilo y los tres grupos viven junto al layout. Con `'tabs'` se vuelve a
// la barra de pestañas (`PanelNav`) con las mismas secciones.
import * as m from '$lib/paraglide/messages.js';

export type AdminNavStyle = 'sidebar' | 'tabs';

export const ADMIN_NAV_STYLE: AdminNavStyle = 'sidebar';

interface Link {
	readonly href: string;
	readonly label: string;
}

/** Secciones de cada grupo, por el último tramo de su ruta (`''` es el resumen). */
const GROUPS = Object.freeze([
	{
		label: m.admin_nav_group_operation,
		sections: Object.freeze(['', 'usuarios', 'facturacion', 'estadisticas'])
	},
	{
		label: m.admin_nav_group_platform,
		sections: Object.freeze(['apps', 'anuncios', 'legal'])
	},
	{
		label: m.admin_nav_group_control,
		sections: Object.freeze(['economia', 'protecciones', 'auditoria'])
	}
]);

function sectionOf(href: string): string {
	return /\/admin(?:\/([^/?]+))?\/?$/.exec(href)?.[1] ?? '';
}

/** Reparte los enlaces (ya resueltos por el servidor) en los tres grupos, en el orden de cada grupo. */
export function adminNavGroups(links: readonly Link[]) {
	return GROUPS.map((group) => ({
		label: group.label(),
		links: group.sections.flatMap((section) =>
			links.filter((link) => sectionOf(link.href) === section)
		)
	}));
}
