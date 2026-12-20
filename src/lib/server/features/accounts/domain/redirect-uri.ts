// Retorno de la autorización de una app de escritorio (spec 003, OA-FR-03; RFC 8252 §7.3): solo la dirección de bucle local,
// con puerto, y el camino exacto que fija la app. Se compara el texto tal cual llega, sin normalizar con `new URL`: lo que no
// coincide carácter a carácter con la forma esperada se rechaza (nada de mayúsculas, `%2e`, barras finales ni comodines).
// Función pura.

const LOOPBACK = /^http:\/\/(127\.0\.0\.1|\[::1\]):([1-9]\d{3,4})(\/[A-Za-z0-9._~/-]*)$/;
const MIN_PORT = 1024;
const MAX_PORT = 65_535;

export interface LoopbackRedirect {
	/** Texto exacto del retorno, ya validado. */
	readonly uri: string;
	readonly host: '127.0.0.1' | '[::1]';
	readonly port: number;
}

/**
 * Valida el retorno contra el camino permitido de la app. Devuelve `null` ante cualquier otra cosa: `localhost`, `https`,
 * `0.0.0.0`, un puerto fuera de 1024–65535 o sin indicar, otro camino (también con barra final, `..` o `%2e`), consulta,
 * fragmento, credenciales, subdominios, IPv6 mapeada o una URL mal formada.
 */
export function parseLoopbackRedirect(value: string, allowedPath: string): LoopbackRedirect | null {
	if (!allowedPath.startsWith('/')) return null;
	const match = LOOPBACK.exec(value);
	if (match === null) return null;
	const [, host, portText, path] = match;
	if (host === undefined || portText === undefined || path === undefined) return null;
	const port = Number(portText);
	if (port < MIN_PORT || port > MAX_PORT) return null;
	if (path !== allowedPath) return null;
	return { uri: value, host: host === '[::1]' ? '[::1]' : '127.0.0.1', port };
}

/** URL a la que vuelve el navegador: el retorno validado más los parámetros dados (ya seguros para una consulta). */
export function redirectWith(uri: string, params: Readonly<Record<string, string>>): string {
	const query = Object.entries(params)
		.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
		.join('&');
	return `${uri}?${query}`;
}
