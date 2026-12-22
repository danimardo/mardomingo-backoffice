// Fechas para mostrar, en español y en la hora de Madrid: el mismo texto en el servidor y en el navegador. Solo
// presentación: los filtros, los CSV y los datos siguen en ISO.
const OPTIONS = Object.freeze({
	timeZone: 'Europe/Madrid',
	day: '2-digit',
	month: '2-digit',
	year: 'numeric'
} as const);
const DATE = new Intl.DateTimeFormat('es-ES', OPTIONS);
const DATE_TIME = new Intl.DateTimeFormat('es-ES', {
	...OPTIONS,
	hour: '2-digit',
	minute: '2-digit'
});

/** «dd/mm/aaaa» a partir de un instante ISO. */
export function formatDate(iso: string): string {
	return DATE.format(new Date(iso));
}

/** «dd/mm/aaaa, hh:mm» a partir de un instante ISO. */
export function formatDateTime(iso: string): string {
	return DATE_TIME.format(new Date(iso));
}
