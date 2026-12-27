// Subidas de foto por cuenta en la última hora, en memoria (spec 011). Una sola instancia: se pierde al reiniciar, lo que está
// aceptado para los límites de peticiones de la v4. Cada lectura descarta las marcas fuera de la ventana.

export const PHOTO_UPLOADS_PER_HOUR = 10;
const WINDOW_MS = 3_600_000;

export interface PhotoRate {
	/** Anota un intento de subida; `false` si la cuenta ya ha agotado los de esta hora. */
	take(userId: string, now: number): boolean;
}

export function createPhotoRate(): PhotoRate {
	const attempts = new Map<string, number[]>();
	return {
		take(userId, now) {
			const recent = (attempts.get(userId) ?? []).filter((at) => now - at < WINDOW_MS);
			const allowed = recent.length < PHOTO_UPLOADS_PER_HOUR;
			attempts.set(userId, allowed ? [...recent, now] : recent);
			return allowed;
		}
	};
}
