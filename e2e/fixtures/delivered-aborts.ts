// Falso positivo de Chromium: al leer una respuesta con `response.body.getReader()` (así lee SvelteKit los `__data.json`),
// a veces la petición se da por cancelada (`net::ERR_ABORTED`) después de haber entregado el cuerpo entero. Se reproduce con
// un `fetch` y su bucle de lectura, sin código de la aplicación (2 de 1.500; con `text()`, ninguna), y ya ocurría en `main`.
// Aquí se cuentan esas peticiones, y solo esas: respuesta 200 sin comprimir cuyos bytes recibidos llegan al
// `Content-Length`. Una carga cortada a medias, sin respuesta o sin longitud declarada sigue haciendo fallar la prueba.
import type { Page } from '@playwright/test';

interface Transfer {
	url: string;
	expected: number | null;
	received: number;
}

export interface DeliveredAborts {
	/** Quita de `problems` un aviso por cada petición cancelada cuyo cuerpo había llegado entero. */
	discount(problems: readonly string[]): Promise<string[]>;
}

export async function watchDeliveredAborts(page: Page): Promise<DeliveredAborts> {
	const session = await page.context().newCDPSession(page);
	const transfers = new Map<string, Transfer>();
	const delivered: string[] = [];

	session.on('Network.requestWillBeSent', ({ requestId, request }) => {
		if (!new URL(request.url).pathname.endsWith('/__data.json')) return;
		transfers.set(requestId, { url: request.url, expected: null, received: 0 });
	});
	session.on('Network.responseReceived', ({ requestId, response }) => {
		const transfer = transfers.get(requestId);
		if (transfer === undefined || response.status !== 200) return;
		const headers = new Map(
			Object.entries(response.headers).map(([name, value]) => [name.toLowerCase(), value])
		);
		const length = headers.get('content-length');
		if (length === undefined || headers.has('content-encoding')) return;
		transfer.expected = Number(length);
	});
	session.on('Network.dataReceived', ({ requestId, dataLength }) => {
		const transfer = transfers.get(requestId);
		if (transfer !== undefined) transfer.received += dataLength;
	});
	session.on('Network.loadingFailed', ({ requestId, errorText }) => {
		const transfer = transfers.get(requestId);
		if (transfer === undefined || errorText !== 'net::ERR_ABORTED') return;
		if (transfer.expected !== null && transfer.received >= transfer.expected) {
			delivered.push(transfer.url);
		}
	});
	await session.send('Network.enable');

	return {
		async discount(problems) {
			// Una ida y vuelta por la sesión: los eventos pendientes llegan antes que la respuesta.
			if (!page.isClosed()) await session.send('Network.enable');
			const remaining = [...problems];
			for (const url of delivered) {
				const index = remaining.indexOf(`requestfailed: ${url} (net::ERR_ABORTED)`);
				if (index !== -1) remaining.splice(index, 1);
			}
			return remaining;
		}
	};
}
