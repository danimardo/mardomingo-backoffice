// Tablas de la funcionalidad `accounts` (data-model.md 2.8): las bases de Better Auth con sus campos propios y
// las tablas propias de autenticación y actividad. Las claves externas hacia `apps` (funcionalidad anterior) son
// `references()`; las que apuntan a funcionalidades posteriores se declaran solo en `schema.ts` (D-03).
import {
	blob,
	check,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import {
	bool,
	boolCheck,
	enumCheck,
	epochMs,
	micro,
	nonNegativeCheck,
	nowMs as now
} from '$lib/server/db/columns';
import { apps } from '../apps/schema';

/**
 * Instante de las tablas que gestiona Better Auth (R02): drizzle convierte `Date` ↔ entero en la frontera, que es lo que
 * Better Auth escribe y lee. El DDL es el mismo que el de `epochMs` (`integer`); solo cambia el tipo de TypeScript.
 */
const authTimestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const AUTH_RATE_SCOPES = Object.freeze([
	'login',
	'signup',
	'resend_verification',
	'password_reset',
	'email_change',
	// Spec 003 (login por navegador): solicitudes de autorización por IP y canjes fallidos por IP y app.
	'oauth_authorize',
	'oauth_token'
] as const);

export const user = sqliteTable(
	'user',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull().default(''),
		email: text('email').notNull().unique(),
		emailVerified: bool('email_verified').notNull().default(false),
		image: text('image'),
		role: text('role').notNull().default('user'),
		banned: bool('banned').notNull().default(false),
		banReason: text('ban_reason'),
		banExpires: authTimestamp('ban_expires'),
		emailNormalized: text('email_normalized'),
		signupAppId: text('signup_app_id').references(() => apps.id, { onDelete: 'restrict' }),
		signupIp: text('signup_ip'),
		// Idioma de la cuenta (spec 007): `null`, sin determinar (correos en español).
		locale: text('locale'),
		// Moneda orientativa (spec 007, lote 10): `null`, según el navegador; `none`, sin equivalencia; o ISO 4217.
		currency: text('currency'),
		// Cierre de la tarjeta de primeros pasos (spec 011): se fija una vez.
		onboardingDismissedAt: epochMs('onboarding_dismissed_at'),
		// Retirada de la foto por el administrador (spec 011): mientras no sea nula, el perfil lo avisa.
		photoRemovedByAdminAt: epochMs('photo_removed_by_admin_at'),
		lastActivityAt: epochMs('last_activity_at'),
		inactivityWarnedAt: epochMs('inactivity_warned_at'),
		deletedAt: epochMs('deleted_at'),
		createdAt: authTimestamp('created_at').notNull().default(now),
		updatedAt: authTimestamp('updated_at').notNull().default(now)
	},
	(table) => [
		check('user_role_not_empty', sql`${sql.identifier('role')} <> ''`),
		check(
			'user_deleted_has_no_email_normalized',
			sql`${sql.identifier('deleted_at')} IS NULL OR ${sql.identifier('email_normalized')} IS NULL`
		),
		check('user_email_verified_bool', boolCheck(table.emailVerified.name)),
		check('user_banned_bool', boolCheck(table.banned.name)),
		// No único (D-11): varias cuentas pueden compartir la forma normalizada; la bienvenida única es de `welcome_grants`.
		index('user_email_normalized_idx').on(table.emailNormalized),
		index('user_signup_ip_created_idx').on(table.signupIp, table.createdAt),
		index('user_unverified_purge_idx').on(table.emailVerified, table.createdAt),
		index('user_signup_app_created_idx').on(table.signupAppId, table.createdAt),
		index('user_inactivity_idx')
			.on(table.lastActivityAt)
			.where(
				sql`${sql.identifier('deleted_at')} IS NULL AND ${sql.identifier('email_verified')} = 1`
			),
		// Un solo administrador (FR-017): índice único sobre una expresión constante, restringido por rol.
		uniqueIndex('one_admin')
			.on(sql`(1)`)
			.where(
				sql`',' || ${sql.identifier('role')} || ',' LIKE '%,admin,%' AND ${sql.identifier('deleted_at')} IS NULL`
			)
	]
);

export const session = sqliteTable(
	'session',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		token: text('token').notNull().unique(),
		expiresAt: authTimestamp('expires_at').notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		impersonatedBy: text('impersonated_by'),
		appId: text('app_id').references(() => apps.id, { onDelete: 'restrict' }),
		deviceName: text('device_name'),
		appVersion: text('app_version'),
		lastUsedAt: epochMs('last_used_at'),
		createdAt: authTimestamp('created_at').notNull().default(now),
		updatedAt: authTimestamp('updated_at').notNull().default(now)
	},
	(table) => [
		index('session_user_idx').on(table.userId),
		index('session_expires_idx').on(table.expiresAt)
	]
);

export const account = sqliteTable(
	'account',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		password: text('password'),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: authTimestamp('access_token_expires_at'),
		refreshTokenExpiresAt: authTimestamp('refresh_token_expires_at'),
		scope: text('scope'),
		createdAt: authTimestamp('created_at').notNull().default(now),
		updatedAt: authTimestamp('updated_at').notNull().default(now)
	},
	(table) => [
		uniqueIndex('account_provider_account_unique').on(table.providerId, table.accountId),
		index('account_user_idx').on(table.userId)
	]
);

export const verification = sqliteTable(
	'verification',
	{
		id: text('id').primaryKey(),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: authTimestamp('expires_at').notNull(),
		createdAt: authTimestamp('created_at').notNull().default(now),
		updatedAt: authTimestamp('updated_at').notNull().default(now)
	},
	(table) => [
		index('verification_identifier_idx').on(table.identifier),
		index('verification_expires_idx').on(table.expiresAt)
	]
);

// Contadores de los límites de autenticación por IP (BE-FR-45, D-02). Sustituyen a la tabla `rate_limit` de Better Auth.
export const authRateLimits = sqliteTable(
	'auth_rate_limits',
	{
		scope: text('scope', { enum: AUTH_RATE_SCOPES }).notNull(),
		ip: text('ip').notNull(),
		count: integer('count').notNull().default(0),
		windowStart: epochMs('window_start').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.scope, table.ip] }),
		check('auth_rate_limits_scope_enum', enumCheck(table.scope.name, AUTH_RATE_SCOPES)),
		check('auth_rate_limits_count_non_negative', nonNegativeCheck(table.count.name)),
		index('auth_rate_limits_window_idx').on(table.windowStart)
	]
);

// Intentos fallidos de inicio de sesión (BE-FR-67). La clave es el HMAC del email normalizado (D-11).
export const loginAttempts = sqliteTable(
	'login_attempts',
	{
		emailNormalizedHash: text('email_normalized_hash').primaryKey(),
		failures: integer('failures').notNull().default(0),
		windowStart: epochMs('window_start').notNull(),
		lockedUntil: epochMs('locked_until')
	},
	(table) => [
		check('login_attempts_failures_non_negative', nonNegativeCheck(table.failures.name)),
		index('login_attempts_window_idx').on(table.windowStart)
	]
);

// Dominios de email desechables (BE-FR-11.2), refrescados semanalmente.
export const disposableDomains = sqliteTable('disposable_domains', {
	domain: text('domain').primaryKey(),
	updatedAt: epochMs('updated_at').notNull().default(now)
});

// Primer login y último uso de cada cuenta por app (D-13; BE-FR-54, BE-FR-85, BE-FR-86).
export const userAppActivity = sqliteTable(
	'user_app_activity',
	{
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		appId: text('app_id')
			.notNull()
			.references(() => apps.id, { onDelete: 'restrict' }),
		firstLoginAt: epochMs('first_login_at').notNull(),
		lastUsedAt: epochMs('last_used_at').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.appId] }),
		index('user_app_activity_app_idx').on(table.appId, table.firstLoginAt)
	]
);

export const OAUTH_INTENTS = Object.freeze(['login', 'register'] as const);
export const OAUTH_AUTHORIZATION_STATUSES = Object.freeze([
	'pending',
	'approved',
	'denied',
	'redeemed',
	'revoked'
] as const);

// Solicitudes de autorización de apps de escritorio por el navegador (spec 003; ADR 0013; data-model.md). Guarda solo el
// resumen (`sha256`) del identificador de la solicitud y del código: ninguno de los dos se puede recuperar de la base.
export const oauthAuthorizations = sqliteTable(
	'oauth_authorizations',
	{
		id: text('id').primaryKey(),
		requestHash: text('request_hash').notNull().unique(),
		appId: text('app_id')
			.notNull()
			.references(() => apps.id, { onDelete: 'restrict' }),
		redirectUri: text('redirect_uri').notNull(),
		state: text('state').notNull(),
		codeChallenge: text('code_challenge').notNull(),
		intent: text('intent', { enum: OAUTH_INTENTS }).notNull(),
		deviceName: text('device_name'),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		status: text('status', { enum: OAUTH_AUTHORIZATION_STATUSES }).notNull(),
		codeHash: text('code_hash').unique(),
		codeExpiresAt: epochMs('code_expires_at'),
		expiresAt: epochMs('expires_at').notNull(),
		// Sin clave foránea: borrar la sesión no debe dejar colgada la fila (sirve para revocarla si el código se reutiliza).
		sessionId: text('session_id'),
		createdAt: epochMs('created_at').notNull(),
		redeemedAt: epochMs('redeemed_at')
	},
	(table) => [
		check('oauth_authorizations_intent_enum', enumCheck(table.intent.name, OAUTH_INTENTS)),
		check(
			'oauth_authorizations_status_enum',
			enumCheck(table.status.name, OAUTH_AUTHORIZATION_STATUSES)
		),
		index('oauth_authorizations_expires_idx').on(table.expiresAt),
		index('oauth_authorizations_app_created_idx').on(table.appId, table.createdAt),
		index('oauth_authorizations_user_idx').on(table.userId)
	]
);

export const INVITATION_STATUSES = Object.freeze([
	'pending',
	'expired',
	'revoked',
	'accepted'
] as const);
export const INVITATION_SEND_STATUSES = Object.freeze(['sending', 'sent', 'failed'] as const);

// Invitaciones con saldo de regalo (spec 009; ADR 0015; data-model.md). Del enlace solo se guarda su resumen (`sha256`). El
// correo, el mensaje y el resumen se anulan al aceptar o a los 30 días de anular o caducar (IN-FR-026).
export const invitations = sqliteTable(
	'invitations',
	{
		id: text('id').primaryKey(),
		email: text('email'),
		message: text('message'),
		locale: text('locale').notNull().default('es'),
		tokenHash: text('token_hash').unique(),
		amountMicro: micro('amount_micro').notNull(),
		expiryDays: integer('expiry_days'),
		noDailyCap: bool('no_daily_cap').notNull().default(false),
		reason: text('reason'),
		revokeReason: text('revoke_reason'),
		adminId: text('admin_id')
			.notNull()
			.references(() => user.id, { onDelete: 'restrict' }),
		status: text('status', { enum: INVITATION_STATUSES }).notNull(),
		sendStatus: text('send_status', { enum: INVITATION_SEND_STATUSES }).notNull(),
		sendCount: integer('send_count').notNull().default(1),
		formKey: text('form_key').notNull().unique(),
		createdAt: epochMs('created_at').notNull(),
		lastSentAt: epochMs('last_sent_at').notNull(),
		linkExpiresAt: epochMs('link_expires_at').notNull(),
		resolvedAt: epochMs('resolved_at'),
		userId: text('user_id').references(() => user.id, { onDelete: 'restrict' })
	},
	(table) => [
		check('invitations_status_enum', enumCheck(table.status.name, INVITATION_STATUSES)),
		check(
			'invitations_send_status_enum',
			enumCheck(table.sendStatus.name, INVITATION_SEND_STATUSES)
		),
		check('invitations_amount_non_negative', nonNegativeCheck(table.amountMicro.name)),
		check(
			'invitations_expiry_days_range',
			sql`${sql.identifier('expiry_days')} IS NULL OR ${sql.identifier('expiry_days')} BETWEEN 1 AND 365`
		),
		check('invitations_send_count_positive', sql`${sql.identifier('send_count')} >= 1`),
		check('invitations_no_daily_cap_bool', boolCheck(table.noDailyCap.name)),
		check(
			'invitations_user_only_accepted',
			sql`${sql.identifier('user_id')} IS NULL OR ${sql.identifier('status')} = 'accepted'`
		),
		// Una sola pendiente por dirección (IN-FR-005).
		uniqueIndex('invitations_pending_email_unique')
			.on(table.email)
			.where(
				sql`${sql.identifier('status')} = 'pending' AND ${sql.identifier('email')} IS NOT NULL`
			),
		index('invitations_created_idx').on(table.createdAt),
		index('invitations_status_link_idx').on(table.status, table.linkExpiresAt),
		index('invitations_user_idx').on(table.userId)
	]
);

/** Foto de perfil (spec 011, ADR 0017): aparte de `user` para que nunca viaje con la fila ni con la sesión. */
export const profilePhotos = sqliteTable(
	'profile_photos',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => user.id, { onDelete: 'cascade' }),
		/** WebP generado por el servidor. */
		image: blob('image', { mode: 'buffer' }).notNull(),
		byteSize: integer('byte_size').notNull(),
		updatedAt: epochMs('updated_at').notNull()
	},
	() => [
		check('profile_photos_byte_size', sql`${sql.identifier('byte_size')} BETWEEN 1 AND 204800`)
	]
);
