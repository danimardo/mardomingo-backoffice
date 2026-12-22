// Ancho del principal por ruta (RD-FR-22, D3, D5). Por defecto el principal mide 60 rem; el resto de rutas piden otro
// ancho con el atributo `data-width` del `<main>`, que el layout raíz calcula con esta función. Función pura.
export type MainWidth = 'default' | 'admin' | 'home' | 'narrow';

export function mainWidthOf(pathname: string): MainWidth {
	if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'admin';
	if (pathname === '/') return 'home';
	if (pathname === '/precios' || pathname.startsWith('/apps/')) return 'narrow';
	return 'default';
}
