// Fechas para mostrar, con la etiqueta de formato de la petición y siempre en la hora de Madrid: el mismo texto en el
// servidor y en el navegador. Solo presentación: los filtros, los CSV y los datos siguen en ISO.
const OPTIONS = Object.freeze({
	timeZone: 'Europe/Madrid',
	day: '2-digit',
	month: '2-digit',
	year: 'numeric'
} as const);

function dateOf(instant: Date | number, formatTag: string): string {
	return new Intl.DateTimeFormat(formatTag, OPTIONS).format(instant);
}

/** La fecha corta del idioma («dd/mm/aaaa» en es-ES) a partir de un instante ISO. */
export function formatDate(iso: string, formatTag: string): string {
	return dateOf(new Date(iso), formatTag);
}

/**
 * Último día válido de algo que caduca en `iso`: en es-ES, una caducidad en la medianoche que cierra el 30/06 se muestra
 * «30/06»; cualquier otro instante conserva su día. Solo presentación: no cambia cuándo caduca.
 */
export function formatLastValidDay(iso: string, formatTag: string): string {
	return dateOf(new Date(iso).getTime() - 1, formatTag);
}

/** Fecha corta y hora («dd/mm/aaaa, hh:mm» en es-ES) a partir de un instante ISO. */
export function formatDateTime(iso: string, formatTag: string): string {
	return new Intl.DateTimeFormat(formatTag, {
		...OPTIONS,
		hour: '2-digit',
		minute: '2-digit'
	}).format(new Date(iso));
}
