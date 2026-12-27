// Catálogo de eventos de `accounts` (contracts/log-events.md 3.8; T099): prefijo `accounts`. Ningún evento lleva
// email, IP ni fecha (Historias 15.19): solo el motivo, el estado o un recuento.
import type { LogEventMeta } from '$lib/server/logging/events';

export type SignupRejectReason =
	| 'validation'
	| 'captcha_invalid'
	| 'disposable_domain'
	| 'ip_limit'
	| 'email_exists'
	| 'legal_version_changed';

export interface AccountsLogFields {
	'accounts.signup.completed': Record<string, never>;
	'accounts.signup.rejected': { reason: SignupRejectReason };
	'accounts.captcha.unavailable': { provider: 'turnstile' };
	'accounts.email.verified': Record<string, never>;
	'accounts.email.dispatch_failed': { err: unknown };
	'accounts.verification.rejected': { reason: 'expired' | 'used' | 'invalid' };
	'accounts.verification.resend_requested': { status: 'sent' | 'suppressed' };
	// `browser`: sesión de app emitida al canjear un código del login por navegador (spec 003; origen de la sesión, OA-FR-09).
	'accounts.login.succeeded': { status: 'web' | 'app' | 'browser' };
	'accounts.login.failed': {
		reason: 'invalid_credentials' | 'not_verified' | 'blocked';
		errorCode: string;
	};
	'accounts.login.locked': { reason: 'too_many_failures'; count: number };
	'accounts.rate_limit.exceeded': {
		reason:
			| 'login'
			| 'signup'
			| 'resend_verification'
			| 'password_reset'
			| 'email_change'
			| 'oauth_authorize'
			| 'oauth_token';
	};
	'accounts.session.rejected': {
		reason:
			'missing_token' | 'expired' | 'revoked' | 'other_app' | 'bearer_on_web' | 'cookie_on_api';
		errorCode: string;
	};
	'accounts.session.renewed': Record<string, never>;
	'accounts.session.revoked': {
		reason:
			| 'logout'
			| 'user_closed_one'
			| 'user_closed_others'
			| 'password_changed'
			| 'email_changed'
			| 'blocked'
			| 'account_deleted'
			| 'admin_closed'
			| 'code_replayed';
		count: number;
	};
	'accounts.password.reset_requested': { status: 'sent' | 'suppressed' };
	'accounts.password.reset_completed': Record<string, never>;
	'accounts.password.changed': { count: number };
	'accounts.password.change_rejected': { reason: 'wrong_password' | 'validation' | 'locked' };
	'accounts.onboarding.dismissed': Record<string, never>;
	'accounts.photo.saved': Record<string, never>;
	'accounts.photo.removed': Record<string, never>;
	'accounts.photo.removed_by_admin': Record<string, never>;
	'accounts.photo.rejected': { reason: 'type' | 'size' | 'dimensions' | 'damaged' | 'rate' };
	'accounts.email_change.requested': { status: 'sent' | 'suppressed' };
	'accounts.email_change.applied': { count: number };
	'accounts.email_change.rejected': {
		reason: 'wrong_password' | 'locked' | 'expired' | 'used' | 'invalid' | 'taken';
	};
	'accounts.user.blocked': { reason: 'admin' | 'chargeback' };
	'accounts.user.unblocked': Record<string, never>;
	'accounts.role.changed': { status: 'tester_on' | 'tester_off' | 'admin_on' };
	'accounts.admin.promoted': Record<string, never>;
	'accounts.admin.promotion_refused': { reason: 'admin_exists' };
	'accounts.guard.denied': { reason: 'anonymous' | 'unverified' | 'not_admin'; httpStatus: number };
	'accounts.unverified.purged': { count: number };
	'accounts.unverified.purge_skipped': { err: unknown };
	'accounts.disposable_domains.refreshed': { count: number };
	'accounts.disposable_domains.refresh_failed': { httpStatus: number };
	// Login de apps de escritorio por el navegador (spec 003, OA-FR-13). Nunca llevan `code`, `state`, `code_verifier`, token ni
	// `redirect_uri`: solo la app, el motivo o un recuento.
	'accounts.oauth.authorize_started': { appId: string; intent: 'login' | 'register' };
	'accounts.oauth.authorize_rejected': { reason: OAuthAuthorizeRejectReason; appId?: string };
	'accounts.oauth.approved': { appId: string };
	'accounts.oauth.denied': { appId: string };
	'accounts.oauth.token_issued': { appId: string };
	'accounts.oauth.token_rejected': { reason: OAuthTokenRejectReason; appId: string };
	'accounts.oauth.code_replayed': { appId: string; count: number };
	// Idioma guardado en la cuenta (spec 007). No lleva el idioma ni la cuenta, solo cómo se fijó.
	'accounts.locale.set': { reason: 'signup' | 'login' | 'invitation' | 'profile' };
	// Invitaciones (spec 009). Nunca llevan el correo, el mensaje ni el enlace.
	'accounts.invitation.created': Record<string, never>;
	'accounts.invitation.send': { status: 'sent' | 'failed' };
	'accounts.invitation.revoked': Record<string, never>;
	'accounts.invitation.erased': Record<string, never>;
	'accounts.invitation.accepted': { status: 'new' | 'existing' };
	'accounts.invitation.rejected': { reason: 'invalid_link' | 'legal_version_changed' };
	'accounts.invitation.signin_failed': { err: unknown };
	'accounts.invitation.purged': { count: number };
}

export type OAuthAuthorizeRejectReason =
	| 'validation'
	| 'unknown_app'
	| 'app_disabled'
	| 'flow_disabled'
	| 'redirect_invalid'
	| 'expired_or_used'
	| 'not_verified'
	| 'blocked'
	| 'terms_required';

export type OAuthTokenRejectReason =
	'invalid_grant' | 'verifier_mismatch' | 'blocked' | 'app_disabled' | 'flow_disabled';

export const ACCOUNTS_LOG_EVENTS = Object.freeze({
	'accounts.signup.completed': { level: 'info', msg: 'Cuenta registrada' },
	'accounts.signup.rejected': { level: 'info', msg: 'Registro rechazado' },
	'accounts.captcha.unavailable': { level: 'warn', msg: 'Captcha no disponible' },
	'accounts.email.verified': { level: 'info', msg: 'Email verificado' },
	'accounts.email.dispatch_failed': {
		level: 'error',
		msg: 'Fallo al enviar un email de cuenta sin esperarlo'
	},
	'accounts.verification.rejected': { level: 'info', msg: 'Verificación rechazada' },
	'accounts.verification.resend_requested': {
		level: 'info',
		msg: 'Reenvío de verificación solicitado'
	},
	'accounts.login.succeeded': { level: 'info', msg: 'Inicio de sesión correcto' },
	'accounts.login.failed': { level: 'info', msg: 'Inicio de sesión fallido' },
	'accounts.login.locked': { level: 'warn', msg: 'Login bloqueado temporalmente' },
	'accounts.rate_limit.exceeded': { level: 'warn', msg: 'Límite por IP de autenticación superado' },
	'accounts.session.rejected': { level: 'info', msg: 'Sesión rechazada' },
	'accounts.session.renewed': { level: 'debug', msg: 'Sesión renovada' },
	'accounts.session.revoked': { level: 'info', msg: 'Sesiones revocadas' },
	'accounts.password.reset_requested': { level: 'info', msg: 'Recuperación solicitada' },
	'accounts.password.reset_completed': { level: 'info', msg: 'Contraseña restablecida' },
	'accounts.password.changed': { level: 'info', msg: 'Contraseña cambiada' },
	'accounts.password.change_rejected': { level: 'info', msg: 'Cambio de contraseña rechazado' },
	'accounts.onboarding.dismissed': { level: 'info', msg: 'Primeros pasos cerrados' },
	'accounts.photo.saved': { level: 'info', msg: 'Foto de perfil guardada' },
	'accounts.photo.removed': { level: 'info', msg: 'Foto de perfil quitada' },
	'accounts.photo.removed_by_admin': {
		level: 'info',
		msg: 'Foto de perfil retirada por el administrador'
	},
	'accounts.photo.rejected': { level: 'info', msg: 'Foto de perfil rechazada' },
	'accounts.email_change.requested': { level: 'info', msg: 'Cambio de email solicitado' },
	'accounts.email_change.applied': { level: 'info', msg: 'Email cambiado' },
	'accounts.email_change.rejected': { level: 'info', msg: 'Cambio de email rechazado' },
	'accounts.user.blocked': { level: 'info', msg: 'Usuario bloqueado' },
	'accounts.user.unblocked': { level: 'info', msg: 'Usuario desbloqueado' },
	'accounts.role.changed': { level: 'info', msg: 'Rol cambiado' },
	'accounts.admin.promoted': { level: 'info', msg: 'Administrador promovido' },
	'accounts.admin.promotion_refused': {
		level: 'error',
		msg: 'Promoción de administrador rechazada'
	},
	'accounts.guard.denied': { level: 'info', msg: 'Acceso denegado por el guard' },
	'accounts.unverified.purged': { level: 'info', msg: 'Cuentas sin verificar eliminadas' },
	'accounts.unverified.purge_skipped': {
		level: 'warn',
		msg: 'Cuenta sin verificar conservada: tiene datos que la retienen'
	},
	'accounts.disposable_domains.refreshed': {
		level: 'info',
		msg: 'Lista de dominios desechables actualizada'
	},
	'accounts.disposable_domains.refresh_failed': {
		level: 'warn',
		msg: 'No se pudo actualizar la lista de dominios desechables'
	},
	'accounts.oauth.authorize_started': { level: 'info', msg: 'Autorización por navegador iniciada' },
	'accounts.oauth.authorize_rejected': {
		level: 'info',
		msg: 'Autorización por navegador rechazada'
	},
	'accounts.oauth.approved': { level: 'info', msg: 'Autorización por navegador aprobada' },
	'accounts.oauth.denied': { level: 'info', msg: 'Autorización por navegador cancelada' },
	'accounts.oauth.token_issued': { level: 'info', msg: 'Sesión de app emitida por navegador' },
	'accounts.oauth.token_rejected': { level: 'warn', msg: 'Canje de código rechazado' },
	'accounts.oauth.code_replayed': { level: 'warn', msg: 'Código de autorización reutilizado' },
	'accounts.locale.set': { level: 'info', msg: 'Idioma de la cuenta fijado' },
	'accounts.invitation.created': { level: 'info', msg: 'Invitación creada' },
	'accounts.invitation.send': { level: 'info', msg: 'Resultado del envío de una invitación' },
	'accounts.invitation.revoked': { level: 'info', msg: 'Invitación anulada' },
	'accounts.invitation.erased': { level: 'info', msg: 'Datos de una invitación borrados' },
	'accounts.invitation.accepted': { level: 'info', msg: 'Invitación aceptada' },
	'accounts.invitation.rejected': { level: 'info', msg: 'Aceptación de invitación rechazada' },
	'accounts.invitation.signin_failed': {
		level: 'error',
		msg: 'Invitación aceptada sin poder iniciar la sesión'
	},
	'accounts.invitation.purged': { level: 'info', msg: 'Invitaciones vencidas purgadas' }
} as const satisfies Record<keyof AccountsLogFields, LogEventMeta>);
