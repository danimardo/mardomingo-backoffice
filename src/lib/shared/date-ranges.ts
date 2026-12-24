// Rangos de fechas de las estadísticas (BE-FR-114). Días civiles de Madrid, con ambos extremos incluidos. Puro: el día de hoy
// lo pasa quien llama.
import { addDays } from './dates';
import { toCivilDate, type CivilDate } from './time';

export interface DayRange {
	readonly desde: CivilDate;
	readonly hasta: CivilDate;
}

export type RangePreset = 'last7' | 'last30' | 'last90' | 'thisMonth' | 'previousMonth';

/** Días del rango que se dibujan uno a uno como máximo: un año y algo. */
export const MAX_CHART_DAYS = 400;

const firstOfMonth = (day: CivilDate): CivilDate => toCivilDate(`${day.slice(0, 8)}01`);

/** Los rangos predefinidos vistos desde `today`, en el orden en que se ofrecen. */
export function rangePresets(today: CivilDate): readonly (DayRange & { key: RangePreset })[] {
	const month = firstOfMonth(today);
	const previousEnd = addDays(month, -1);
	return [
		{ key: 'last7', desde: addDays(today, -6), hasta: today },
		{ key: 'last30', desde: addDays(today, -29), hasta: today },
		{ key: 'last90', desde: addDays(today, -89), hasta: today },
		{ key: 'thisMonth', desde: month, hasta: today },
		{ key: 'previousMonth', desde: firstOfMonth(previousEnd), hasta: previousEnd }
	];
}

/**
 * Todos los días de `desde` a `hasta`, para que la gráfica no salte los días sin datos. `null` si el rango supera
 * `MAX_CHART_DAYS`: entonces se dibujan solo los días con datos.
 */
export function daysOfRange(desde: CivilDate, hasta: CivilDate): CivilDate[] | null {
	const days: CivilDate[] = [];
	for (let day = desde; day <= hasta; day = addDays(day, 1)) {
		if (days.length === MAX_CHART_DAYS) return null;
		days.push(day);
	}
	return days;
}
