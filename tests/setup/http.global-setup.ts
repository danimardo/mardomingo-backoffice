// Arranca la aplicación construida para las pruebas HTTP (T035, R16). Elige un puerto libre, usa una BD temporal
// y secretos aleatorios, y espera a que el healthcheck responda. El proceso se lanza sin shell.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { send } from '../http/client';
import { startOpenRouterMock } from '../mock-servers/openrouter';
import { startMistralMock } from '../mock-servers/mistral';
import { startResendMock } from '../mock-servers/resend';
import { startTurnstileMock } from '../mock-servers/turnstile';
import { prepareMediaOperations } from '../builders/media-account';
import { openDatabase } from '$lib/server/db/client';
import { createSystemClock } from '$lib/server/adapters/clock/clock';
import { session, user } from '$lib/server/features/accounts/schema';
import { createIdGenerator } from '$lib/server/shared/ids';
import { createFakeLogger } from '../builders/fake-logger';
import { seededRandomBytes } from '../builders/ids';
import {
	activateChatOperation,
	acceptCurrentLegal,
	grantChatWelcome
} from '../builders/chat-account';
import { addSpeechOperation } from '../builders/speech';
import { SEEDED_APP_ID } from './integration.global-setup';

declare module 'vitest' {
	export interface ProvidedContext {
		httpBaseUrl: string;
		/** Token Bearer de la cuenta de chat sembrada (T178), compartida por varios ficheros: su saldo no es exacto. */
		httpChatToken: string;
		/** Token Bearer de la cuenta de `api-ai-chat`, que sigue su saldo cobro a cobro y no la comparte con nadie. */
		httpChatBalanceToken: string;
		/** Token Bearer de una cuenta dedicada a los límites y al freno, que no comparte estado con la de chat (T208). */
		httpRateToken: string;
		/** Token Bearer de una tercera cuenta propia, para el límite de la app (V14). */
		httpAppLimitToken: string;
		/** Token Bearer de una cuenta propia para `/ai/speech`, que no comparte saldo con la de chat (spec 002, T044). */
		httpSpeechToken: string;
		/** Simulador de OpenRouter que usa el servidor construido (T178). */
		openrouterMockUrl: string;
		/** Simulador de Voxtral que usa el servidor construido (T187). */
		mistralMockUrl: string;
		/** Base SQLite del servidor construido, para preparar el estado que aún no tiene pantalla (V09). */
		httpDatabasePath: string;
	}
}

const DAY_MS = 24 * 60 * 60 * 1000;
const CHAT_USER_ID = 'usr_http_chat';
const RATE_USER_ID = 'usr_http_rate';

const DIR = join('tests', '.tmp', 'http');

function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer();
		probe.unref();
		probe.on('error', reject);
		probe.listen(0, '127.0.0.1', () => {
			const address = probe.address();
			if (address === null || typeof address === 'string') {
				reject(new Error('No se pudo reservar un puerto libre.'));
				return;
			}
			probe.close(() => {
				resolve(address.port);
			});
		});
	});
}

async function waitForHealth(baseUrl: string, timeoutMs: number): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const result = await send(baseUrl, '/api/v1/health');
			if (result.status === 200) return;
		} catch {
			// Aún no escucha: se reintenta.
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error(`La aplicación no respondió en ${String(timeoutMs)} ms.`);
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
	if (!existsSync(join('build', 'index.js'))) {
		const built = spawnSync('pnpm', ['build'], { shell: true, stdio: 'inherit' });
		if (built.status !== 0) throw new Error('Falló la construcción para las pruebas HTTP.');
	}

	rmSync(DIR, { recursive: true, force: true });
	mkdirSync(DIR, { recursive: true });
	const port = await freePort();
	const baseUrl = `http://127.0.0.1:${String(port)}`;
	const secret = randomBytes(32).toString('hex');

	const openrouter = await startOpenRouterMock();
	const mistral = await startMistralMock();
	const turnstile = await startTurnstileMock();
	const resend = await startResendMock();
	const child: ChildProcess = spawn(process.execPath, [join('build', 'index.js')], {
		env: {
			APP_ENV: 'test',
			PORT: String(port),
			HOST: '127.0.0.1',
			PUBLIC_API_URL: baseUrl,
			PUBLIC_WEB_URL: `http://localhost:${String(port)}`,
			BETTER_AUTH_URL: `http://localhost:${String(port)}`,
			DATABASE_PATH: join(DIR, 'app.db'),
			BETTER_AUTH_SECRET: secret,
			EMAIL_HASH_KEY: randomBytes(32).toString('hex'),
			LOG_LEVEL: 'debug',
			MOCK_OPENROUTER_URL: openrouter.url,
			MOCK_MISTRAL_URL: mistral.url,
			// Captcha y email del registro y de la recuperación contra sus simuladores (R12; T109).
			MOCK_TURNSTILE_URL: turnstile.url,
			MOCK_RESEND_URL: resend.url,
			BODY_SIZE_LIMIT: '10M',
			// Como detrás del proxy de producción: la IP del cliente es la de X-Forwarded-For, a un salto (T208, T209).
			ADDRESS_HEADER: 'x-forwarded-for',
			XFF_DEPTH: '1',
			// Producción no regala saldo (spec 002); las pruebas de la API parten de la bienvenida de 1.000 créditos.
			E2E_WELCOME_CREDITS: '1000000000'
		},
		stdio: 'ignore'
	});

	await waitForHealth(baseUrl, 30_000);
	project.provide('httpBaseUrl', baseUrl);
	// La base la migra y la siembra el propio servidor al arrancar; la cuenta de chat se escribe después, en la misma base.
	const chatToken = randomBytes(32).toString('hex');
	{
		const { sqlite, db } = openDatabase(join(DIR, 'app.db'));
		try {
			activateChatOperation(db);
			prepareMediaOperations(db);
			addSpeechOperation(db, 'speech_http', 'gemini');
		} finally {
			sqlite.close();
		}
	}
	seedChatAccount(join(DIR, 'app.db'), chatToken, {
		id: CHAT_USER_ID,
		email: 'chat@ejemplo.es',
		sessionId: 'ses_http_chat',
		seed: 91
	});
	project.provide('httpChatToken', chatToken);
	const rateToken = randomBytes(32).toString('hex');
	seedChatAccount(join(DIR, 'app.db'), rateToken, {
		id: RATE_USER_ID,
		email: 'rate@ejemplo.es',
		sessionId: 'ses_http_rate',
		seed: 92
	});
	project.provide('httpRateToken', rateToken);
	const appLimitToken = randomBytes(32).toString('hex');
	seedChatAccount(join(DIR, 'app.db'), appLimitToken, {
		id: 'usr_http_applimit',
		email: 'applimit@ejemplo.es',
		sessionId: 'ses_http_applimit',
		seed: 93
	});
	project.provide('httpAppLimitToken', appLimitToken);
	const speechToken = randomBytes(32).toString('hex');
	seedChatAccount(join(DIR, 'app.db'), speechToken, {
		id: 'usr_http_speech',
		email: 'speech@ejemplo.es',
		sessionId: 'ses_http_speech',
		seed: 94
	});
	project.provide('httpSpeechToken', speechToken);
	const chatBalanceToken = randomBytes(32).toString('hex');
	seedChatAccount(join(DIR, 'app.db'), chatBalanceToken, {
		id: 'usr_http_chat_balance',
		email: 'chat-saldo@ejemplo.es',
		sessionId: 'ses_http_chat_balance',
		seed: 95
	});
	project.provide('httpChatBalanceToken', chatBalanceToken);
	project.provide('openrouterMockUrl', openrouter.url);
	project.provide('mistralMockUrl', mistral.url);
	project.provide('httpDatabasePath', join(DIR, 'app.db'));

	return async () => {
		// En Windows la BD sigue abierta hasta que el proceso termina: se espera antes de borrarla.
		await new Promise<void>((resolve) => {
			child.once('exit', () => {
				resolve();
			});
			child.kill();
		});
		await openrouter.close();
		await mistral.close();
		await turnstile.close();
		await resend.close();
		rmSync(DIR, { recursive: true, force: true });
	};
}

/**
 * Cuenta verificada con una sesión de la app `secretario`, la operación de chat activa, la aceptación vigente de los
 * documentos legales y la bienvenida. El token Bearer es la propia `session.token`: el servidor lo firma al leerlo.
 */
function seedChatAccount(
	file: string,
	token: string,
	account: {
		readonly id: string;
		readonly email: string;
		readonly sessionId: string;
		readonly seed: number;
	}
): void {
	const { sqlite, db } = openDatabase(file);
	try {
		const clock = createSystemClock();
		const now = new Date(clock.now());
		db.insert(user)
			.values({
				id: account.id,
				email: account.email,
				emailNormalized: account.email,
				emailVerified: true,
				createdAt: now,
				updatedAt: now
			})
			.run();
		db.insert(session)
			.values({
				id: account.sessionId,
				userId: account.id,
				token,
				expiresAt: new Date(now.getTime() + 30 * DAY_MS),
				appId: SEEDED_APP_ID,
				deviceName: 'Prueba HTTP',
				appVersion: '4.0.0',
				createdAt: now,
				updatedAt: now
			})
			.run();
		const deps = {
			db,
			logger: createFakeLogger(),
			clock,
			ids: createIdGenerator(seededRandomBytes(account.seed))
		};
		grantChatWelcome(deps, account.id);
		acceptCurrentLegal(deps, account.id);
	} finally {
		sqlite.close();
	}
}
