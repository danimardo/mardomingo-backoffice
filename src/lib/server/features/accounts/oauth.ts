// Login de apps de escritorio por el navegador (spec 003; ADR 0013): OAuth 2.0 Authorization Code con PKCE (S256), cliente
// público y retorno por loopback. La página de autorización crea una solicitud (`startAuthorization`), la persona la confirma
// con su sesión web (`approveAuthorization`, `denyAuthorization`) y la app canjea el código por la sesión de app habitual
// (`redeemAuthorization`). El código y el identificador de la solicitud solo existen en claro en la URL del navegador: la base
// guarda su `sha256`. Ningún registro lleva `code`, `state`, `code_verifier`, token ni `redirect_uri` (OA-FR-13).
import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import {
	browserLoginByIdOf,
	browserLoginOf,
	type BrowserLoginApp
} from '$lib/server/features/apps';
import {
	acceptDocuments,
	pendingAcceptancesOf,
	type PendingAcceptance
} from '$lib/server/features/legal';
import { immediateTransaction } from '$lib/server/db/tx';
import { AppError } from '$lib/server/shared/errors';
import { toEpochMs } from '$lib/shared/time';
import { SESSION_EXPIRES_IN_SECONDS } from './auth';
import { AuthorizeQuery } from './contract';
import { CODE_TTL_MS, REQUEST_TTL_MS, isDecidable, isRedeemable } from './domain/oauth-state';
import { rateLimitKeyOf } from './domain/ip-key';
import { matches } from './pkce';
import { parseLoopbackRedirect, redirectWith } from './domain/redirect-uri';
import type { OAuthAuthorizeRejectReason, OAuthTokenRejectReason } from './events';
import {
	approveAuthorization,
	attachSession,
	claimCode,
	deleteSessionById,
	denyAuthorization,
	digestOf,
	failuresInWindow,
	findByCodeHash,
	findByRequestHash,
	insertAuthorization,
	revokeAuthorization,
	type OAuthAuthorization
} from './oauth-repository';
import { rememberLocale } from './locale';
import type { Locale } from '$lib/shared/locale';
import { bumpRateCounter, revocationMarksOf } from './repository';
import { session, user } from './schema';
import {
	ipRateLimited,
	issueAppSession,
	numberSetting,
	type AccountsDeps,
	type AppLoginResult
} from './service';

const MINUTE_MS = 60 * 1000;
const TOKEN_FAILURE_WINDOW_MS = 15 * MINUTE_MS;
const DEVICE_NAME_MAX = 64;

/** Lo que la página de error enseña: nunca la causa exacta, solo si tiene sentido volver a intentarlo. */
export type AuthorizeRejection = OAuthAuthorizeRejectReason;

export type StartResult =
	| {
			readonly kind: 'started';
			readonly requestId: string;
			readonly intent: 'login' | 'register';
			readonly appSlug: string;
	  }
	| { readonly kind: 'rejected'; readonly reason: AuthorizeRejection };

/** Nombre de equipo para mostrar y guardar: sin caracteres de control, recortado, o `null` si queda vacío (OA-FR-05). */
export function cleanDeviceName(value: string | null | undefined): string | null {
	if (value === undefined || value === null) return null;
	const cleaned = value.replace(/\p{C}/gu, '').trim();
	const cut = Array.from(cleaned).slice(0, DEVICE_NAME_MAX).join('').trim();
	return cut === '' ? null : cut;
}

function appOf(deps: AccountsDeps, slug: string): BrowserLoginApp | undefined {
	return browserLoginOf(deps.apps, slug);
}

/** ¿Está la app en condiciones de iniciar o completar el flujo? Devuelve el motivo si no. */
function appRejection(app: BrowserLoginApp | undefined): AuthorizeRejection | null {
	if (app === undefined) return 'unknown_app';
	if (app.status !== 'active') return 'app_disabled';
	if (!app.enabled) return 'flow_disabled';
	return null;
}

function reject(deps: AccountsDeps, reason: AuthorizeRejection, appId?: string): StartResult {
	deps.logger.emit('accounts.oauth.authorize_rejected', {
		reason,
		...(appId === undefined ? {} : { appId })
	});
	return { kind: 'rejected', reason };
}

/**
 * `GET /autorizar` (OA-FR-01 a OA-FR-04): valida la petición, y si es correcta crea una solicitud de 10 minutos y devuelve su
 * identificador opaco. Una petición inválida **no** redirige nunca al retorno: la ruta muestra una página de error. Superado el
 * límite por IP lanza `RATE_LIMITED` (OA-FR-12).
 */
export function startAuthorization(
	deps: AccountsDeps,
	input: { readonly query: Readonly<Record<string, string>>; readonly remoteIp: string | null }
): StartResult {
	const now = deps.clock.now();
	if (input.remoteIp !== null) {
		ipRateLimited(
			deps,
			'oauth_authorize',
			input.remoteIp,
			now,
			MINUTE_MS,
			numberSetting(deps, 'oauth_authorize_per_ip_minute')
		);
	}
	const parsed = AuthorizeQuery.safeParse(input.query);
	if (!parsed.success) return reject(deps, 'validation');
	const query = parsed.data;

	const app = appOf(deps, query.client_id);
	const refusal = appRejection(app);
	if (refusal !== null || app === undefined) return reject(deps, refusal ?? 'unknown_app', app?.id);

	const redirect = parseLoopbackRedirect(query.redirect_uri, app.redirectPath);
	if (redirect === null) return reject(deps, 'redirect_invalid', app.id);

	const requestId = randomBytes(32).toString('base64url');
	immediateTransaction(deps.db, (tx) => {
		insertAuthorization(tx, {
			id: randomUUID(),
			requestHash: digestOf(requestId),
			appId: app.id,
			redirectUri: redirect.uri,
			state: query.state,
			codeChallenge: query.code_challenge,
			intent: query.intent,
			deviceName: cleanDeviceName(query.device_name),
			now,
			expiresAt: toEpochMs(now + REQUEST_TTL_MS)
		});
	});
	deps.logger.emit('accounts.oauth.authorize_started', { appId: app.id, intent: query.intent });
	return { kind: 'started', requestId, intent: query.intent, appSlug: app.slug };
}

export interface AuthorizationView {
	readonly appName: string;
	readonly appSlug: string;
	/** Nombre de equipo que dice la app: sin verificar. */
	readonly deviceName: string | null;
	readonly intent: 'login' | 'register';
}

/** Solicitud vigente y pendiente por su identificador de la URL, o `undefined` si no existe, caducó o ya se usó. */
function pendingRequest(deps: AccountsDeps, requestId: string): OAuthAuthorization | undefined {
	const row = findByRequestHash(deps.db, digestOf(requestId));
	if (row === undefined) return undefined;
	return isDecidable(
		{ status: row.status, expiresAt: row.expiresAt, codeExpiresAt: row.codeExpiresAt },
		deps.clock.now()
	)
		? row
		: undefined;
}

/**
 * Lo que enseña la confirmación (OA-FR-05): el nombre de la app sale de nuestra base, no de la petición. `undefined` si la
 * solicitud no existe, caducó o ya no está pendiente.
 */
export function authorizationOf(
	deps: AccountsDeps,
	requestId: string,
	locale: Locale = 'es'
): AuthorizationView | undefined {
	const row = pendingRequest(deps, requestId);
	if (row === undefined) return undefined;
	const app = browserLoginByIdOf(deps.apps, row.appId, locale);
	if (app === undefined) return undefined;
	return { appName: app.name, appSlug: app.slug, deviceName: row.deviceName, intent: row.intent };
}

export type ApproveResult =
	| { readonly kind: 'approved'; readonly redirectTo: string }
	| { readonly kind: 'gone' }
	| {
			readonly kind: 'rejected';
			readonly reason: 'not_verified' | 'blocked' | 'app_disabled' | 'flow_disabled';
	  }
	| { readonly kind: 'terms_required'; readonly pending: readonly PendingAcceptance[] };

/** Documentos legales pendientes de la cuenta para mostrar en la confirmación (OA-FR-10). */
export function pendingDocumentsOf(
	deps: AccountsDeps,
	userId: string
): readonly PendingAcceptance[] {
	return pendingAcceptancesOf(deps.db, userId, deps.clock.now());
}

/**
 * «Permitir» (OA-FR-05, OA-FR-06, OA-FR-10): con la sesión web de la cuenta, genera el código (60 s, solo se guarda su
 * resumen) y devuelve la URL de retorno. Exige cuenta verificada y sin bloquear, app activa con el flujo activado y los
 * documentos legales pendientes aceptados (`acceptedTerms`). Nunca emite nada si la solicitud ya no está pendiente.
 */
export function approveAuthorizationRequest(
	deps: AccountsDeps,
	input: {
		readonly requestId: string;
		readonly userId: string;
		readonly acceptedTerms: boolean;
		readonly remoteIp: string | null;
		/** Lo que pide el navegador: solo se usa si la cuenta aún no tiene idioma. */
		readonly localeHint?: Locale | undefined;
		/** Idioma de la confirmación, para registrar el de los documentos aceptados (ID-FR-023). */
		readonly shownIn?: Locale | undefined;
	}
): ApproveResult {
	const row = pendingRequest(deps, input.requestId);
	if (row === undefined) return { kind: 'gone' };

	const account = deps.db
		.select({ verified: user.emailVerified, banned: user.banned, deletedAt: user.deletedAt })
		.from(user)
		.where(eq(user.id, input.userId))
		.get();
	if (account === undefined || account.deletedAt !== null || account.banned) {
		deps.logger.emit('accounts.oauth.authorize_rejected', { reason: 'blocked', appId: row.appId });
		return { kind: 'rejected', reason: 'blocked' };
	}
	if (!account.verified) {
		deps.logger.emit('accounts.oauth.authorize_rejected', {
			reason: 'not_verified',
			appId: row.appId
		});
		return { kind: 'rejected', reason: 'not_verified' };
	}
	const refusal = appRejection(browserLoginByIdOf(deps.apps, row.appId));
	if (refusal === 'app_disabled' || refusal === 'flow_disabled' || refusal === 'unknown_app') {
		deps.logger.emit('accounts.oauth.authorize_rejected', { reason: refusal, appId: row.appId });
		return { kind: 'rejected', reason: refusal === 'unknown_app' ? 'app_disabled' : refusal };
	}

	const now = deps.clock.now();
	const pending = pendingAcceptancesOf(deps.db, input.userId, now);
	if (pending.length > 0) {
		if (!input.acceptedTerms) {
			deps.logger.emit('accounts.oauth.authorize_rejected', {
				reason: 'terms_required',
				appId: row.appId
			});
			return { kind: 'terms_required', pending };
		}
		acceptDocuments(deps.legal, {
			userId: input.userId,
			appId: row.appId,
			ip: input.remoteIp,
			now,
			shownIn: input.shownIn,
			accepted: pending
		});
	}

	const code = randomBytes(32).toString('base64url');
	const approved = immediateTransaction(deps.db, (tx) =>
		approveAuthorization(tx, {
			id: row.id,
			userId: input.userId,
			codeHash: digestOf(code),
			codeExpiresAt: toEpochMs(now + CODE_TTL_MS),
			now
		})
	);
	if (!approved) return { kind: 'gone' };
	rememberLocale(deps, input.userId, input.localeHint, 'login');
	deps.logger.emit('accounts.oauth.approved', { appId: row.appId });
	return {
		kind: 'approved',
		redirectTo: redirectWith(row.redirectUri, { code, state: row.state })
	};
}

export type DenyResult =
	{ readonly kind: 'denied'; readonly redirectTo: string } | { readonly kind: 'gone' };

/** «Cancelar» (OA-FR-06): la solicitud queda `denied` y la app recibe `error=access_denied` con su `state`. */
export function denyAuthorizationRequest(deps: AccountsDeps, requestId: string): DenyResult {
	const row = pendingRequest(deps, requestId);
	if (row === undefined) return { kind: 'gone' };
	const denied = immediateTransaction(deps.db, (tx) => denyAuthorization(tx, row.id));
	if (!denied) return { kind: 'gone' };
	deps.logger.emit('accounts.oauth.denied', { appId: row.appId });
	return {
		kind: 'denied',
		redirectTo: redirectWith(row.redirectUri, { error: 'access_denied', state: row.state })
	};
}

// ---------------------------------------------------------------------------------------------------------------------
// Canje del código (OA-FR-07, OA-FR-08)

export interface RedeemInput {
	readonly code: string;
	readonly verifier: string;
	readonly redirectUri: string;
	readonly appId: string;
	readonly appVersion: string | null;
	readonly deviceName: string | null;
	readonly remoteIp: string | null;
}

function failureKey(input: Pick<RedeemInput, 'appId' | 'remoteIp'>): string {
	return `app:${input.appId}:${input.remoteIp === null ? 'unknown' : rateLimitKeyOf(input.remoteIp)}`;
}

/** Cuenta un canje fallido de esta IP y app; los correctos no cuentan (OA-FR-12). */
function countFailure(deps: AccountsDeps, input: RedeemInput): void {
	immediateTransaction(deps.db, (tx) => {
		bumpRateCounter(
			tx,
			'oauth_token',
			failureKey(input),
			deps.clock.now(),
			TOKEN_FAILURE_WINDOW_MS
		);
	});
}

/** Un único error para todas las causas: mismo mensaje y mismos `details` (OA-FR-08). */
function invalidGrant(
	deps: AccountsDeps,
	input: RedeemInput,
	reason: OAuthTokenRejectReason
): never {
	countFailure(deps, input);
	deps.logger.emit('accounts.oauth.token_rejected', { reason, appId: input.appId });
	throw new AppError('INVALID_GRANT');
}

/**
 * Canje del código por la sesión de app (OA-FR-07, OA-FR-08). Valida el código, la app, el retorno idéntico y el verificador
 * PKCE en tiempo constante; marca el código como usado y crea la sesión en **una sola transacción sin `await`**, de modo que
 * dos canjes simultáneos no emiten dos sesiones. Todo fallo responde `INVALID_GRANT`. Un verificador o un retorno que no
 * corresponden **invalidan** la solicitud (RFC 9700: quien interceptó el código no puede probar verificadores) y la
 * reutilización de un código ya canjeado revoca además la sesión que emitió.
 */
export function redeemAuthorization(deps: AccountsDeps, input: RedeemInput): AppLoginResult {
	const now = deps.clock.now();
	const failures = failuresInWindow(
		deps.db,
		'oauth_token',
		failureKey(input),
		now,
		TOKEN_FAILURE_WINDOW_MS
	);
	if (
		failures !== null &&
		failures.count >= numberSetting(deps, 'oauth_token_failures_per_15min')
	) {
		deps.logger.emit('accounts.rate_limit.exceeded', { reason: 'oauth_token' });
		const remainingMs = failures.windowStart + TOKEN_FAILURE_WINDOW_MS - now;
		throw new AppError('RATE_LIMITED', {
			retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000))
		});
	}

	const row = findByCodeHash(deps.db, digestOf(input.code));
	if (row === undefined) return invalidGrant(deps, input, 'invalid_grant');

	if (row.status === 'redeemed') {
		// Código reutilizado: se revoca la sesión que emitió y la solicitud (OA-FR-08).
		const revoked = immediateTransaction(deps.db, (tx) => {
			const { sessionId } = revokeAuthorization(tx, row.id);
			return sessionId === null ? 0 : deleteSessionById(tx, sessionId);
		});
		deps.logger.emit('accounts.oauth.code_replayed', { appId: row.appId, count: revoked });
		if (revoked > 0)
			deps.logger.emit('accounts.session.revoked', { reason: 'code_replayed', count: revoked });
		return invalidGrant(deps, input, 'invalid_grant');
	}
	if (
		!isRedeemable(
			{ status: row.status, expiresAt: row.expiresAt, codeExpiresAt: row.codeExpiresAt },
			now
		)
	) {
		return invalidGrant(deps, input, 'invalid_grant');
	}

	const mismatch =
		row.appId !== input.appId ||
		row.redirectUri !== input.redirectUri ||
		!matches(row.codeChallenge, input.verifier);
	if (mismatch) {
		immediateTransaction(deps.db, (tx) => revokeAuthorization(tx, row.id));
		return invalidGrant(deps, input, 'verifier_mismatch');
	}

	const refusal = appRejection(browserLoginByIdOf(deps.apps, row.appId));
	if (refusal === 'app_disabled') {
		deps.logger.emit('accounts.oauth.token_rejected', { reason: 'app_disabled', appId: row.appId });
		throw new AppError('APP_DISABLED');
	}
	if (refusal !== null) return invalidGrant(deps, input, 'flow_disabled');

	const owner = row.userId;
	const marks = owner === null ? undefined : revocationMarksOf(deps.db, owner);
	if (owner === null || marks === undefined || marks.deleted || marks.banned) {
		immediateTransaction(deps.db, (tx) => revokeAuthorization(tx, row.id));
		deps.logger.emit('accounts.oauth.token_rejected', { reason: 'blocked', appId: row.appId });
		throw new AppError('ACCOUNT_BLOCKED');
	}

	const token = randomBytes(32).toString('base64url');
	const deviceName = cleanDeviceName(input.deviceName) ?? row.deviceName;
	const claimed = immediateTransaction(deps.db, (tx) => {
		if (!claimCode(tx, row.id, now)) return false;
		const sessionId = randomUUID();
		tx.insert(session)
			.values({
				id: sessionId,
				userId: owner,
				token,
				expiresAt: new Date(now + SESSION_EXPIRES_IN_SECONDS * 1000),
				ipAddress: input.remoteIp,
				userAgent: null,
				appId: input.appId,
				deviceName,
				appVersion: input.appVersion,
				lastUsedAt: now,
				createdAt: new Date(now),
				updatedAt: new Date(now)
			})
			.run();
		attachSession(tx, row.id, sessionId);
		return true;
	});
	// Otro canje ganó la carrera: este recibe el mismo error que cualquier código ya usado.
	if (!claimed) return invalidGrant(deps, input, 'invalid_grant');

	const result = issueAppSession(deps, {
		token,
		appId: input.appId,
		deviceName,
		appVersion: input.appVersion,
		origin: 'browser'
	});
	deps.logger.emit('accounts.oauth.token_issued', { appId: input.appId });
	return result;
}
