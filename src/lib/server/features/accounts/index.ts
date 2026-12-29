// API pública de `accounts` (ARCHITECTURE.md §4). `createAccounts` monta Better Auth con sus callbacks de email y
// devuelve los casos de uso ya enlazados a sus dependencias. La composición lo llama una vez, en `init`.
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { RequestEvent } from '@sveltejs/kit';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { ImageProcessor } from '$lib/server/adapters/image/image-processor';
import type { CaptchaVerifier } from '$lib/server/adapters/turnstile/captcha-verifier';
import type { Db } from '$lib/server/db/client';
import type { Logger } from '$lib/server/logging/logger';
import type { IdGenerator } from '$lib/server/shared/ids';
import type { EpochMs } from '$lib/shared/time';
import type { AppsDeps } from '$lib/server/features/apps';
import type { Credits } from '$lib/server/features/credits';
import { hashNormalizedEmail } from './email-hash';
import { normalizeEmail } from './domain/email';
import type { LegalDeps } from '$lib/server/features/legal';
import { createEmailDispatcher } from './email-dispatch';
import { enabledLocales } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';
import { setCurrency } from './currency';
import {
	exportPhoto,
	photoOf,
	photoRemovedByAdmin,
	photoVersionOf,
	rejectPhoto,
	removePhoto,
	savePhoto,
	type PhotoDeps,
	type PhotoExport,
	type PhotoInput,
	type SavePhotoOutcome,
	type StoredPhoto
} from './photo';
import { createPhotoRate } from './photo-rate.cache';
import { dismissOnboarding, onboardingFactsOf, type OnboardingAccountFacts } from './onboarding';
import { localeOfUser, setLocale } from './locale';
import { sendAccountEmail, type NotificationsDeps } from '$lib/server/features/notifications';
import { createAuth, type Auth } from './auth';
import {
	login,
	loginFromApp,
	logout,
	promoteAdminIfEligible,
	readSession,
	register,
	requestPasswordReset,
	resendVerification,
	resetPassword,
	verifyEmail,
	resetTokenStateOf,
	verificationTokenStateOf,
	type AccountsBase,
	type AccountsDeps,
	type LoginInput,
	touchAppSession,
	type AppLoginInput,
	type AppLoginResult,
	type RegisterInput
} from './service';

export { blockAccount, seedDisposableDomains } from './service';
export { removePhotoByAdmin } from './photo';
export type { PhotoExport, PhotoRejection, SavePhotoOutcome, StoredPhoto } from './photo';
export { initialsOf } from './domain/initials';
export { CROP_SCALE, type CropPpm } from './domain/crop';
export { onboardingStateOf, type OnboardingState, type OnboardingStep } from './domain/onboarding';
import {
	approveAuthorizationRequest,
	authorizationOf,
	denyAuthorizationRequest,
	pendingDocumentsOf,
	redeemAuthorization,
	startAuthorization,
	type ApproveResult,
	type AuthorizationView,
	type DenyResult,
	type RedeemInput,
	type StartResult
} from './oauth';
export type { ApproveResult, AuthorizationView, DenyResult, RedeemInput, StartResult };
import { changePassword } from './password-change';
import {
	acceptInvitation,
	checkInvitation,
	createInvitation,
	eraseInvitation,
	eraseInvitationsOf,
	exportInvitations,
	invitationDetail,
	invitationOfToken,
	listInvitations,
	purgeInvitations,
	resendInvitation,
	revokeInvitation,
	type AcceptInvitationInput,
	type AcceptInvitationOutcome,
	type CreateInvitationInput,
	type CreateInvitationOutcome,
	type InvitationCheck,
	type InvitationDeps,
	type InvitationExport,
	type InvitationList,
	type InvitationOffer,
	type InvitationView,
	type ResendOutcome,
	type ResolveOutcome
} from './invitations';
import type { InvitationOrder, SortDirection } from './invitations-repository';
export type {
	AcceptInvitationOutcome,
	CreateInvitationOutcome,
	InvitationCheck,
	InvitationExport,
	InvitationList,
	InvitationOffer,
	InvitationOrder,
	InvitationView,
	ResendOutcome,
	ResolveOutcome,
	SortDirection
};
export {
	EXPIRY_DAYS_DEFAULT,
	EXPIRY_DAYS_MAX,
	INVITATION_CREDITS_MAX,
	MESSAGE_MAX_LENGTH,
	messageIssueOf,
	invitationReasonIssueOf,
	type InvitationState
} from './domain/invitation';
import {
	anonymizeUser,
	clearSessionCookie,
	checkCurrentPassword,
	exportProfile,
	revokeAllSessions,
	type PasswordCheck,
	type ProfileExport
} from './erasure';
export type { PasswordCheck, ProfileExport } from './erasure';
import {
	confirmEmailChange,
	requestEmailChange,
	type EmailChangeConfirmOutcome,
	type EmailChangeRequestOutcome
} from './email-change';
import {
	clearInactivityWarning,
	inactivityCandidates,
	markInactivityWarned,
	purgeAuthAttempts,
	purgeExpiredSessions,
	purgeExpiredVerifications,
	purgeSignupIps,
	purgeUnverified,
	type InactivityCandidate
} from './retention';
export type { InactivityCandidate } from './retention';
export { sessionsOf, type SessionView } from './sessions';
export { sessionDtoOf, type SessionDto } from './presenters';
export { closeOtherSession, closeOtherSessions } from './close-session';
export { recipientOf, signupAppIdOf, type Recipient } from './user-email';
export { appsUsedBy } from './apps-used';
export { touchActivity } from './activity';
export type { EmailChangeConfirmOutcome, EmailChangeRequestOutcome } from './email-change';
export { accessFor, denialOf, type Access, type Requirement, type SessionUser } from './guards';
export type { AppLoginInput, AppLoginResult } from './service';
import { denialOf, type Access, type SessionUser } from './guards';
export {
	AppLoginBody,
	AppLoginResponse,
	AuthorizeQuery,
	PendingAcceptanceSchema,
	ResendVerificationBody,
	TokenRequestBody
} from './contract';
export { ACCOUNTS_LOG_EVENTS, type AccountsLogFields } from './events';
export { normalizeEmail } from './domain/email';
export type { AccountsBase, LoginInput, RegisterInput };

export interface AccountsConfig {
	readonly db: Db;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
	readonly captcha: CaptchaVerifier;
	/** Saneado de la foto de perfil. */
	readonly images: ImageProcessor;
	readonly notifications: NotificationsDeps;
	readonly apps: AppsDeps;
	readonly legal: LegalDeps;
	/** Bolsa de bienvenida al verificar (BE-FR-12, D-20): `accounts` → `credits`. */
	readonly credits: Credits;
	readonly emailHashKey: string;
	readonly adminEmail: string | null;
	readonly authSecret: string;
	/** Origen público de la web: `BETTER_AUTH_URL` y base de los enlaces de los emails. */
	readonly publicWebUrl: string;
	/** Idiomas activos; por defecto, los compilados. */
	readonly enabledLocales?: () => readonly Locale[];
	/** Solo en la web: escribe la cookie desde las actions. */
	readonly requestEvent?: () => RequestEvent;
}

/** Qué tipo de token se consulta: el de verificación (JWT) o el de recuperación (opaco en Better Auth). */
export type TokenKind = 'verification' | 'reset';

/** Invitaciones con saldo de regalo (spec 009). Las de administración las llaman rutas ya protegidas. */
export interface Invitations {
	check(email: string): InvitationCheck;
	create(input: CreateInvitationInput): Promise<CreateInvitationOutcome>;
	resend(input: { readonly adminId: string; readonly id: string }): Promise<ResendOutcome>;
	revoke(input: {
		readonly adminId: string;
		readonly id: string;
		readonly reason: string;
	}): ResolveOutcome;
	erase(input: {
		readonly adminId: string;
		readonly id: string;
		readonly reason: string;
	}): ResolveOutcome;
	list(input: {
		readonly page: number;
		readonly order: InvitationOrder;
		readonly direction: SortDirection;
	}): InvitationList;
	detail(id: string): InvitationView | null;
	/** Lo que ofrece un enlace, o `null`; los intentos no válidos cuentan para el límite por IP. */
	byToken(token: string, remoteIp: string | null): InvitationOffer | null;
	accept(input: AcceptInvitationInput): Promise<AcceptInvitationOutcome>;
}

export interface ProfilePhotos {
	save(userId: string, input: PhotoInput): Promise<SavePhotoOutcome>;
	/** Registra el rechazo de un fichero que ni se llega a leer (demasiado grande). */
	rejectSize(userId: string): SavePhotoOutcome;
	remove(userId: string): void;
	of(userId: string): StoredPhoto | null;
	/** Fecha de la foto, o `null` si no hay. */
	versionOf(userId: string): number | null;
	removedByAdmin(userId: string): boolean;
	/** Exportación RGPD. Solo `privacy`. */
	exportOf(userId: string): PhotoExport | null;
}

export interface Accounts {
	readonly invitations: Invitations;
	readonly photos: ProfilePhotos;
	/** Idioma elegido en el perfil. `false` si no está activo o solo hay uno. */
	setLocale(userId: string, locale: Locale): boolean;
	/** Guarda la moneda elegida para la equivalencia (`null`: según el navegador). La ruta valida la lista cerrada. */
	setCurrency(userId: string, currency: string | null): void;
	/** Lo que `accounts` sabe para los primeros pasos (BE-FR-129). */
	onboardingFacts(userId: string): OnboardingAccountFacts;
	/** Cierra la tarjeta de primeros pasos para siempre; repetirlo no cambia nada. */
	dismissOnboarding(userId: string): void;
	/**
	 * Retención (IN-FR-026, BE-FR-83): vacía las invitaciones anuladas o caducadas hace 30 días y borra las resueltas antes de
	 * `resolvedBefore`. Solo `privacy`.
	 */
	purgeInvitations(resolvedBefore: EpochMs): number;
	/** Exportación RGPD: la invitación con la que se creó o premió la cuenta. Solo `privacy`. */
	exportInvitations(userId: string): InvitationExport[];
	/** Borrado de la cuenta: anula los motivos de su invitación. Solo `privacy`. */
	eraseInvitationsOf(userId: string): void;
	/**
	 * Comprueba la contraseña actual para confirmar acciones destructivas (BE-FR-07), con el contador de sesión de la cuenta
	 * (BE-FR-45, BE-FR-67; C-24), aparte del login: `locked` con los minutos que faltan si se ha superado.
	 */
	checkCurrentPassword(userId: string, password: string): Promise<PasswordCheck>;
	/** Borrado de la cuenta: cierra todas las sesiones de todas las apps. Solo `privacy`. */
	revokeAllSessions(userId: string): number;
	/** Borrado de la cuenta: anonimiza `user` y borra credenciales, tokens y actividad. Solo `privacy`. */
	anonymizeUser(userId: string): boolean;
	/** Borra la cookie de sesión de la petición tras borrar la cuenta (W29). */
	clearSessionCookie(headers: Headers): Promise<void>;
	/** Limpieza de cuentas sin verificar con más de `ttlDays` días: borrado físico (BE-FR-68). */
	purgeUnverified(ttlDays: number): number;
	/** Retención (BE-FR-83): sesiones caducadas antes del corte. Solo `privacy`. */
	purgeExpiredSessions(before: EpochMs): number;
	/** Retención: contadores de límites por IP e intentos de login antiguos, sin bloqueo vigente. Solo `privacy`. */
	purgeAuthAttempts(before: EpochMs): number;
	/** Retención: tokens de verificación y recuperación caducados antes del corte. Solo `privacy`. */
	purgeExpiredVerifications(before: EpochMs): number;
	/** IP de las altas anteriores al corte; la cuenta se conserva. */
	purgeSignupIps(before: EpochMs): number;
	/** Cuentas que pueden estar inactivas o ya avisadas (BE-FR-86). Solo `privacy`. */
	inactivityCandidates(cutoff: EpochMs): InactivityCandidate[];
	markInactivityWarned(userId: string, at: EpochMs): void;
	clearInactivityWarning(userId: string): void;
	/** Perfil y dispositivos para la exportación RGPD (BE-FR-08). */
	exportProfile(userId: string): ProfileExport | null;
	/**
	 * Pide el cambio de email: contraseña actual, enlace de 24 h a la dirección nueva (W27, T266). Superado el límite de intentos
	 * de sesión de la cuenta lanza `AppError('LOGIN_TEMPORARILY_LOCKED')` con `retryAfterMinutes` (C-24).
	 */
	requestEmailChange(input: {
		readonly userId: string;
		readonly currentPassword: string;
		readonly newEmail: string;
		readonly remoteIp: string | null;
	}): Promise<EmailChangeRequestOutcome>;
	/** Aplica el cambio desde el enlace de W14: cierra las sesiones salvo la actual y avisa a la dirección anterior (T266, C-19). */
	confirmEmailChange(
		token: string,
		currentSessionId?: string | null
	): Promise<EmailChangeConfirmOutcome>;
	/**
	 * Cambio de contraseña con la actual; cierra las demás sesiones (W27, T266). Superado el límite de intentos de sesión
	 * de la cuenta lanza `AppError('LOGIN_TEMPORARILY_LOCKED')` con `retryAfterMinutes` (C-24).
	 */
	changePassword(
		headers: Headers,
		input: {
			readonly currentPassword: string;
			readonly newPassword: string;
			/** IP real del cliente (`getClientAddress()`): la sesión nueva la guarda (C-35). */
			readonly remoteIp?: string | null;
		}
	): Promise<'changed' | 'wrong_password'>;
	register(input: RegisterInput): Promise<{ readonly sentTo: string }>;
	resendVerification(input: {
		readonly email: string;
		readonly remoteIp: string | null;
	}): Promise<void>;
	verifyEmail(token: string): Promise<{ readonly userId: string }>;
	login(input: LoginInput): Promise<{ readonly redirectTo: string }>;
	requestPasswordReset(input: {
		readonly email: string;
		readonly remoteIp: string | null;
	}): Promise<void>;
	resetPassword(input: { readonly token: string; readonly password: string }): Promise<void>;
	logout(headers: Headers): Promise<void>;
	loginFromApp(input: AppLoginInput): Promise<AppLoginResult>;
	/** `GET /autorizar`: crea la solicitud de autorización de una app de escritorio o la rechaza sin redirigir (spec 003). */
	startAuthorization(input: {
		readonly query: Readonly<Record<string, string>>;
		readonly remoteIp: string | null;
	}): StartResult;
	/** La solicitud pendiente por el identificador de la URL, o `undefined` si no existe, caducó o ya se usó. */
	authorizationOf(requestId: string, locale?: Locale): AuthorizationView | undefined;
	/** Documentos legales que la cuenta aún debe aceptar para autorizar. */
	pendingDocumentsOf(userId: string): ReturnType<typeof pendingDocumentsOf>;
	/** «Permitir»: genera el código de 60 s y devuelve la URL de retorno. */
	approveAuthorization(input: {
		readonly requestId: string;
		readonly userId: string;
		readonly acceptedTerms: boolean;
		readonly remoteIp: string | null;
		readonly localeHint?: Locale | undefined;
		readonly shownIn?: Locale | undefined;
	}): ApproveResult;
	/** «Cancelar»: la app recibe `error=access_denied`. */
	denyAuthorization(requestId: string): DenyResult;
	/** `POST /auth/token`: canje del código por la sesión de app. Todo fallo es `INVALID_GRANT`. */
	redeemAuthorization(input: RedeemInput): AppLoginResult;
	touchAppSession(input: {
		readonly sessionId: string;
		readonly userId: string;
		readonly appId: string;
	}): void;
	/** Estado sin consumir el token: `verification` (JWT, con «used») o `reset` (opaco, «valid» o «invalid»). */
	tokenState(token: string, kind: TokenKind): 'valid' | 'used' | 'invalid';
	readSession(headers: Headers): ReturnType<typeof readSession>;
	/** Solo pruebas: espera a que terminen los emails de cuenta enviados sin esperar (C-17). */
	drainEmails(): Promise<void>;
	auth: Auth;
}

/** Enlace de un email de la cuenta: la ruta propia de la web y el token, codificado (R02). */
function linkTo(publicWebUrl: string, path: string, token: string): string {
	return `${publicWebUrl}${path}?token=${encodeURIComponent(token)}`;
}

/** Clave de idempotencia de un email de verificación o recuperación: el mismo token es el mismo envío. */
function keyOf(kind: string, token: string): string {
	return `${kind}-${createHash('sha256').update(token, 'utf8').digest('hex')}`;
}

export function createAccounts(config: AccountsConfig): Accounts {
	const emails = createEmailDispatcher(config.logger);
	const base: AccountsBase = {
		db: config.db,
		logger: config.logger,
		clock: config.clock,
		ids: config.ids,
		captcha: config.captcha,
		notifications: config.notifications,
		apps: config.apps,
		legal: config.legal,
		emailHashKey: config.emailHashKey,
		adminEmail: config.adminEmail,
		emails,
		enabledLocales: config.enabledLocales ?? enabledLocales
	};

	const auth = createAuth({
		db: config.db,
		secret: config.authSecret,
		baseUrl: config.publicWebUrl,
		// Better Auth espera la promesa del callback: el envío se lanza sin esperarlo (C-17).
		sendVerification: (email, userId, token) => {
			emails.dispatch(() =>
				sendAccountEmail(config.notifications, {
					reason: 'verification',
					to: email,
					locale: localeOfUser(config.db, userId),
					link: linkTo(config.publicWebUrl, '/verificar', token),
					idempotencyKey: keyOf('verification', token)
				})
			);
			return Promise.resolve();
		},
		sendPasswordReset: (email, userId, token) => {
			emails.dispatch(() =>
				sendAccountEmail(config.notifications, {
					reason: 'password_reset',
					to: email,
					locale: localeOfUser(config.db, userId),
					link: linkTo(config.publicWebUrl, '/recuperar/nueva', token),
					idempotencyKey: keyOf('password-reset', token)
				})
			);
			return Promise.resolve();
		},
		onEmailVerified: (userId, email) => {
			promoteAdminIfEligible(base, userId, email);
			// Transacción propia de `credits`: la bienvenida se concede una vez por forma normalizada (BE-FR-11.5).
			config.credits.grantWelcome({
				userId,
				emailNormalizedHash: hashNormalizedEmail(normalizeEmail(email), config.emailHashKey)
			});
		},
		...(config.requestEvent === undefined ? {} : { requestEvent: config.requestEvent })
	});

	const deps: AccountsDeps = { ...base, auth };
	const invitationDeps: InvitationDeps = {
		...deps,
		credits: config.credits,
		publicWebUrl: config.publicWebUrl
	};
	const photoDeps: PhotoDeps = {
		db: config.db,
		clock: config.clock,
		logger: config.logger,
		images: config.images,
		rate: createPhotoRate()
	};
	return {
		auth,
		photos: {
			save: (userId, input) => savePhoto(photoDeps, userId, input),
			rejectSize: (userId) => rejectPhoto(photoDeps.logger, userId, 'size'),
			remove: (userId) => {
				removePhoto(photoDeps, userId);
			},
			of: (userId) => photoOf(photoDeps.db, userId),
			versionOf: (userId) => photoVersionOf(photoDeps.db, userId),
			removedByAdmin: (userId) => photoRemovedByAdmin(photoDeps.db, userId),
			exportOf: (userId) => exportPhoto(photoDeps.db, userId)
		},
		invitations: {
			check: (email) => checkInvitation(invitationDeps, email),
			create: (input) => createInvitation(invitationDeps, input),
			resend: (input) => resendInvitation(invitationDeps, input),
			revoke: (input) => revokeInvitation(invitationDeps, input),
			erase: (input) => eraseInvitation(invitationDeps, input),
			list: (input) => listInvitations(invitationDeps, input),
			detail: (id) => invitationDetail(invitationDeps, id),
			byToken: (token, remoteIp) => invitationOfToken(invitationDeps, token, remoteIp),
			accept: (input) => acceptInvitation(invitationDeps, input)
		},
		purgeInvitations: (resolvedBefore) => purgeInvitations(invitationDeps, resolvedBefore),
		exportInvitations: (userId) => exportInvitations(invitationDeps, userId),
		eraseInvitationsOf: (userId) => {
			eraseInvitationsOf(invitationDeps, userId);
		},
		drainEmails: () => emails.drain(),
		setLocale: (userId, locale) => setLocale(deps, userId, locale),
		setCurrency: (userId, currency) => {
			setCurrency(deps.db, userId, currency);
		},
		onboardingFacts: (userId) => onboardingFactsOf(deps.db, userId),
		dismissOnboarding: (userId) => {
			dismissOnboarding(deps, userId);
		},
		changePassword: (headers, input) => changePassword(deps, headers, input),
		checkCurrentPassword: (userId, password) => checkCurrentPassword(deps, userId, password),
		revokeAllSessions: (userId) => revokeAllSessions(deps, userId),
		anonymizeUser: (userId) => anonymizeUser(deps, userId),
		clearSessionCookie: (headers) => clearSessionCookie(deps, headers),
		exportProfile: (userId) => exportProfile(deps, userId),
		purgeUnverified: (ttlDays) => purgeUnverified(deps, ttlDays),
		purgeExpiredSessions: (before) => purgeExpiredSessions(deps, before),
		purgeAuthAttempts: (before) => purgeAuthAttempts(deps, before),
		purgeExpiredVerifications: (before) => purgeExpiredVerifications(deps, before),
		purgeSignupIps: (before) => purgeSignupIps(deps, before),
		inactivityCandidates: (cutoff) => inactivityCandidates(deps, cutoff),
		markInactivityWarned: (userId, at) => {
			markInactivityWarned(deps, userId, at);
		},
		clearInactivityWarning: (userId) => {
			clearInactivityWarning(deps, userId);
		},
		requestEmailChange: (input) =>
			requestEmailChange(deps, { ...input, publicWebUrl: config.publicWebUrl }),
		confirmEmailChange: (token, currentSessionId) =>
			Promise.resolve(confirmEmailChange(deps, token, currentSessionId ?? null)),
		register: (input) => register(deps, input),
		resendVerification: (input) => resendVerification(deps, input),
		verifyEmail: (token) => verifyEmail(deps, token),
		login: (input) => login(deps, input),
		requestPasswordReset: (input) => requestPasswordReset(deps, input),
		resetPassword: (input) => resetPassword(deps, input),
		logout: (headers) => logout(deps, headers),
		loginFromApp: (input) => loginFromApp(deps, input),
		startAuthorization: (input) => startAuthorization(deps, input),
		authorizationOf: (requestId, locale) => authorizationOf(deps, requestId, locale),
		pendingDocumentsOf: (userId) => pendingDocumentsOf(deps, userId),
		approveAuthorization: (input) => approveAuthorizationRequest(deps, input),
		denyAuthorization: (requestId) => denyAuthorizationRequest(deps, requestId),
		redeemAuthorization: (input) => redeemAuthorization(deps, input),
		touchAppSession: (input) => {
			touchAppSession(deps, input);
		},
		tokenState: (token, kind) =>
			kind === 'reset' ? resetTokenStateOf(deps, token) : verificationTokenStateOf(deps, token),
		readSession: (headers) => readSession(deps, headers)
	};
}

const SESSION_USER = z.object({
	id: z.string(),
	email: z.string(),
	emailVerified: z.boolean(),
	banned: z.boolean().nullish(),
	role: z.string().nullish(),
	locale: z.string().nullish(),
	currency: z.string().nullish()
});

/** Usuario de la sesión en la forma que usan los guards; `null` si la forma no encaja. */
export function sessionUserOf(raw: unknown): SessionUser | null {
	const parsed = SESSION_USER.safeParse(raw);
	if (!parsed.success) return null;
	return {
		id: parsed.data.id,
		email: parsed.data.email,
		emailVerified: parsed.data.emailVerified,
		banned: parsed.data.banned === true,
		role: parsed.data.role ?? 'user',
		locale: parsed.data.locale ?? null,
		currency: parsed.data.currency ?? null
	};
}
/**
 * Registra en `accounts.guard.denied` una denegación del guard (motivo y estado HTTP, sin datos personales). Las rutas la
 * llaman antes de redirigir; un acceso permitido no hace nada.
 */
export function reportDenial(logger: Logger, access: Access): void {
	const denial = denialOf(access);
	if (denial !== null) logger.emit('accounts.guard.denied', denial);
}

export { safeRedirect } from './domain/redirect';

// Administración de usuarios (T305–T306). Las dependencias incluyen la auditoría; las llama solo la composición (W34–W35).
export {
	blockUser,
	closeUserSessions,
	searchUsers,
	setTester,
	unblockUser,
	userCount,
	verifiedRecipients,
	accountView,
	type AccountView,
	ADMIN_USERS_PAGE_SIZE,
	type AdminUsersDeps,
	type UserRow,
	type UserSearchPage
} from './admin-users';

// Altas, primeros inicios de sesión y cuentas activas para estadísticas (BE-FR-54; T318). Solo lectura.
export {
	activeUsersBetween,
	firstLoginsBetween,
	invitationSignupsBetween,
	signupsBetween,
	type FirstLoginFact,
	type SignupFact
} from './stats-facts';

// Refresco de la lista de dominios desechables (T340).
export { applyDisposableDomains } from './disposable-refresh';
