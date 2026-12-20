// Campo de fecha y hora de los formularios de administración (F-019): `AAAA-MM-DDTHH:MM` en UTC, con `T` o con un espacio.
// `Date.parse` de V8 acepta casi cualquier texto («1 enero», «2026/10/1»), así que el formato se valida con una expresión
// regular y el calendario se comprueba reconstruyendo la fecha (rechaza el 31 de febrero o las 25:00).

export type MinuteInstant =
	| { readonly kind: 'empty' }
	| { readonly kind: 'ok'; readonly ms: number }
	| { readonly kind: 'invalid' };

const FORMAT = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/;

export function parseUtcMinute(value: string): MinuteInstant {
	const text = value.trim();
	if (text === '') return { kind: 'empty' };
	const match = FORMAT.exec(text);
	if (match === null) return { kind: 'invalid' };
	const [year, month, day, hour, minute] = match.slice(1).map(Number);
	if (
		year === undefined ||
		month === undefined ||
		day === undefined ||
		hour === undefined ||
		minute === undefined
	) {
		return { kind: 'invalid' };
	}
	const ms = Date.UTC(year, month - 1, day, hour, minute);
	const date = new Date(ms);
	const sameCalendar =
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day &&
		date.getUTCHours() === hour &&
		date.getUTCMinutes() === minute;
	return sameCalendar ? { kind: 'ok', ms } : { kind: 'invalid' };
}
