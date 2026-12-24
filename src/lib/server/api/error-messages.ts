// Texto de cada código de error, en español, desde Paraglide (contracts/api-v1.md 1.4). El mapa es
// exhaustivo por tipo: un código nuevo sin mensaje no compila.
import * as m from '$lib/paraglide/messages.js';
import type { Locale as MessageLocale } from '$lib/paraglide/runtime.js';
import type { ErrorCode } from '$lib/server/shared/errors';

type ErrorMessage = (
	inputs?: Record<string, never>,
	options?: { locale?: MessageLocale }
) => string;

export const ERROR_MESSAGES: Readonly<Record<ErrorCode, ErrorMessage>> = Object.freeze({
	VALIDATION_ERROR: m.errors_validation_error,
	UNKNOWN_APP: m.errors_unknown_app,
	UNAUTHENTICATED: m.errors_unauthenticated,
	INVALID_CREDENTIALS: m.errors_invalid_credentials,
	INSUFFICIENT_BALANCE: m.errors_insufficient_balance,
	DAILY_FREE_LIMIT_REACHED: m.errors_daily_free_limit_reached,
	EMAIL_NOT_VERIFIED: m.errors_email_not_verified,
	ACCOUNT_BLOCKED: m.errors_account_blocked,
	INVALID_GRANT: m.errors_invalid_grant,
	TERMS_ACCEPTANCE_REQUIRED: m.errors_terms_acceptance_required,
	ORIGIN_NOT_ALLOWED: m.errors_origin_not_allowed,
	NOT_FOUND: m.errors_not_found,
	METHOD_NOT_ALLOWED: m.errors_method_not_allowed,
	REQUEST_IN_PROGRESS: m.errors_request_in_progress,
	DUPLICATE_REQUEST: m.errors_duplicate_request,
	SYNC_CONFLICT: m.errors_sync_conflict,
	PAYLOAD_TOO_LARGE: m.errors_payload_too_large,
	AUDIO_TOO_LONG: m.errors_audio_too_long,
	OPERATION_TOO_EXPENSIVE: m.errors_operation_too_expensive,
	CHARGE_LIMIT_EXCEEDED: m.errors_charge_limit_exceeded,
	UPGRADE_REQUIRED: m.errors_upgrade_required,
	RATE_LIMITED: m.errors_rate_limited,
	LOGIN_TEMPORARILY_LOCKED: m.errors_login_temporarily_locked,
	INTERNAL_ERROR: m.errors_internal_error,
	CONTENT_REJECTED: m.errors_content_rejected,
	VOICE_UNAVAILABLE: m.errors_voice_unavailable,
	PROVIDER_ERROR: m.errors_provider_error,
	TRANSCRIPTION_FAILED: m.errors_transcription_failed,
	MAINTENANCE: m.errors_maintenance,
	SERVICE_LIMITED: m.errors_service_limited,
	APP_DISABLED: m.errors_app_disabled,
	PROVIDER_TIMEOUT: m.errors_provider_timeout,
	FORBIDDEN: m.errors_forbidden,
	WRONG_PASSWORD: m.errors_wrong_password,
	SESSION_NOT_FOUND: m.errors_session_not_found,
	SESSION_EXPIRED: m.errors_session_expired,
	CAPTCHA_INVALID: m.errors_captcha_invalid,
	DISPOSABLE_DOMAIN: m.errors_disposable_domain,
	TOKEN_EXPIRED: m.errors_token_expired,
	TOKEN_USED: m.errors_token_used,
	TOKEN_INVALID: m.errors_token_invalid,
	SLUG_TAKEN: m.errors_slug_taken,
	ALREADY_BLOCKED: m.errors_already_blocked,
	CANNOT_BLOCK_SELF: m.errors_cannot_block_self,
	PACK_INACTIVE: m.errors_pack_inactive,
	PURCHASE_NOT_AVAILABLE: m.errors_purchase_not_available,
	LEGAL_VERSION_CHANGED: m.errors_legal_version_changed,
	PAYMENT_NOT_REFUNDABLE: m.errors_payment_not_refundable,
	NOTHING_SELECTED: m.errors_nothing_selected,
	BILLING_PROFILE_INCOMPLETE: m.errors_billing_profile_incomplete,
	PAYMENT_PROVIDER_ERROR: m.errors_payment_provider_error,
	REGISTRATION_IP_LIMIT: m.errors_registration_ip_limit
});
