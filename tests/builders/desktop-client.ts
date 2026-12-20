// Cliente de pruebas que simula una app de escritorio (spec 003, T004): genera el verificador PKCE y su desafío S256, construye
// la URL de `/autorizar`, recibe la redirección en un servidor de bucle local (`127.0.0.1:<puerto libre>`) y canjea el código
// en `POST /api/v1/auth/token`. Lo usan las pruebas de integración, HTTP y E2E. Todos los valores son sintéticos.
import { createHash, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { Db } from '$lib/server/db/client';
import { apps } from '$lib/server/features/apps/schema';
import { eq } from 'drizzle-orm';

export const CALLBACK_PATH = '/callback';

export interface Pkce {
	readonly verifier: string;
	readonly challenge: string;
}

/** Verificador de 43–128 caracteres (por defecto 64) y su desafío `base64url(SHA-256)`. */
export function newPkce(length = 64): Pkce {
	const verifier = randomBytes(96).toString('base64url').slice(0, length);
	const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url');
	return { verifier, challenge };
}

export function newState(): string {
	return randomBytes(16).toString('base64url');
}

export interface AuthorizeParams {
	readonly response_type: string;
	readonly client_id: string;
	readonly redirect_uri: string;
	readonly state: string;
	readonly code_challenge: string;
	readonly code_challenge_method: string;
	readonly intent?: string;
	readonly device_name?: string;
}

/** Parámetros válidos de `/autorizar`; cada prueba sobrescribe lo que quiere romper (`undefined` borra el campo). */
export function authorizeParams(
	pkce: Pkce,
	overrides: Partial<Record<keyof AuthorizeParams, string | undefined>> = {}
): Record<string, string> {
	const base: Record<string, string | undefined> = {
		response_type: 'code',
		client_id: 'secretario',
		redirect_uri: `http://127.0.0.1:49731${CALLBACK_PATH}`,
		state: newState(),
		code_challenge: pkce.challenge,
		code_challenge_method: 'S256',
		intent: 'login',
		device_name: 'Equipo Secretario A1B2',
		...overrides
	};
	return Object.fromEntries(
		Object.entries(base).filter((entry): entry is [string, string] => entry[1] !== undefined)
	);
}

/** Activa (o no) el login por navegador de una app en `apps.settings_overrides`, como lo haría el panel. */
export function setBrowserLogin(
	db: Db,
	slug: string,
	settings: { enabled: boolean; redirectPath?: string }
): void {
	const overrides = {
		browser_login_enabled: settings.enabled,
		...(settings.redirectPath === undefined
			? {}
			: { browser_login_redirect_path: settings.redirectPath })
	};
	db.update(apps).set({ settingsOverrides: overrides }).where(eq(apps.slug, slug)).run();
}

/** Servidor de retorno en el bucle local: guarda la primera petición que llega al camino de la app. */
export interface LoopbackServer {
	readonly port: number;
	readonly redirectUri: string;
	/** Espera la petición de retorno; devuelve su `code`, `state` y `error`. */
	received(
		timeoutMs?: number
	): Promise<{ code: string | null; state: string | null; error: string | null }>;
	close(): Promise<void>;
}

export async function listenLoopback(path: string = CALLBACK_PATH): Promise<LoopbackServer> {
	let resolveReceived: (value: {
		code: string | null;
		state: string | null;
		error: string | null;
	}) => void = () => undefined;
	const first = new Promise<{ code: string | null; state: string | null; error: string | null }>(
		(resolve) => {
			resolveReceived = resolve;
		}
	);
	const server: Server = createServer((request, response) => {
		const url = new URL(request.url ?? '/', 'http://127.0.0.1');
		if (url.pathname !== path) {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
		response.end('<!doctype html><title>Listo</title><p>Ya puedes volver a la app.</p>');
		resolveReceived({
			code: url.searchParams.get('code'),
			state: url.searchParams.get('state'),
			error: url.searchParams.get('error')
		});
	});
	await new Promise<void>((resolve) => {
		server.listen(0, '127.0.0.1', resolve);
	});
	const address = server.address();
	if (address === null || typeof address === 'string')
		throw new Error('el servidor de retorno no tiene puerto');
	const port = address.port;
	return {
		port,
		redirectUri: `http://127.0.0.1:${String(port)}${path}`,
		received: (timeoutMs = 10_000) =>
			Promise.race([
				first,
				new Promise<never>((_, reject) => {
					setTimeout(() => {
						reject(new Error('el retorno por loopback no llegó a tiempo'));
					}, timeoutMs).unref();
				})
			]),
		close: () =>
			new Promise<void>((resolve) => {
				server.close(() => {
					resolve();
				});
				server.closeAllConnections();
			})
	};
}
