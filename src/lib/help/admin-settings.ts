// Ayuda por parámetro de configuración (spec 011, T014). Una entrada por clave de `SETTING_SCHEMAS` (lo exige
// tests/architecture/field-help.test.ts). El «recomendado» es el valor por defecto que pasa el `load`; no se copia aquí.
// Solo español.
import * as m from '$lib/paraglide/messages.js';
import type { HelpContent } from '$lib/shared/help';

const PURPOSES: Readonly<Record<string, () => string>> = Object.freeze({
	min_balance_to_operate: () => m.admin_economy_explain_min_balance_to_operate(),
	max_debt: () => m.admin_economy_explain_max_debt(),
	daily_cap_no_purchase: () => m.admin_economy_explain_daily_cap_no_purchase(),
	hold_ttl_seconds: () => m.admin_economy_explain_hold_ttl_seconds(),
	global_daily_free_cost_brake_eur: () =>
		m.admin_economy_explain_global_daily_free_cost_brake_eur(),
	openrouter_balance_alert_usd: () => m.admin_economy_explain_openrouter_balance_alert_usd(),
	model_price_change_alert_pct: () => m.admin_economy_explain_model_price_change_alert_pct(),
	price_reference_window_days: () => m.admin_economy_explain_price_reference_window_days(),
	price_reference_min_samples: () => m.admin_economy_explain_price_reference_min_samples(),
	app_import_max_kb: () => m.admin_economy_explain_app_import_max_kb(),
	app_import_max_operations: () => m.admin_economy_explain_app_import_max_operations(),
	app_import_max_operation_cost_micro: () =>
		m.admin_economy_explain_app_import_max_operation_cost_micro(),
	app_import_max_margin_ppm: () => m.admin_economy_explain_app_import_max_margin_ppm(),
	credits_per_eur_purchase: () => m.admin_help_setting_credits_per_eur_purchase(),
	credits_per_eur_usage: () => m.admin_help_setting_credits_per_eur_usage(),
	fx_buffer_pct: () => m.admin_help_setting_fx_buffer_pct(),
	fx_stale_alert_days: () => m.admin_help_setting_fx_stale_alert_days(),
	margin_global: () => m.admin_help_setting_margin_global(),
	provider_fee_pct_openrouter: () => m.admin_help_setting_provider_fee_pct_openrouter(),
	provider_fee_pct_mistral: () => m.admin_help_setting_provider_fee_pct_mistral(),
	provider_fee_pct_gemini: () => m.admin_help_setting_provider_fee_pct_gemini(),
	provider_fee_pct_openai: () => m.admin_help_setting_provider_fee_pct_openai(),
	voxtral_price_per_minute_usd: () => m.admin_help_setting_voxtral_price_per_minute_usd(),
	tts_gemini_price_per_1k_chars_usd: () => m.admin_help_setting_tts_gemini_price_per_1k_chars_usd(),
	tts_openai_price_per_1k_chars_usd: () => m.admin_help_setting_tts_openai_price_per_1k_chars_usd(),
	welcome_credits: () => m.admin_help_setting_welcome_credits(),
	free_credits_expiry_days: () => m.admin_help_setting_free_credits_expiry_days(),
	free_expiry_warning_days: () => m.admin_help_setting_free_expiry_warning_days(),
	chars_per_token_estimate: () => m.admin_help_setting_chars_per_token_estimate(),
	image_input_token_estimate: () => m.admin_help_setting_image_input_token_estimate(),
	idempotency_window_minutes: () => m.admin_help_setting_idempotency_window_minutes(),
	registrations_per_ip_24h: () => m.admin_help_setting_registrations_per_ip_24h(),
	signup_attempts_per_ip_hour: () => m.admin_help_setting_signup_attempts_per_ip_hour(),
	login_max_failures: () => m.admin_help_setting_login_max_failures(),
	login_lock_minutes: () => m.admin_help_setting_login_lock_minutes(),
	login_per_ip_15min: () => m.admin_help_setting_login_per_ip_15min(),
	resend_verification_per_ip_hour: () => m.admin_help_setting_resend_verification_per_ip_hour(),
	password_reset_per_ip_hour: () => m.admin_help_setting_password_reset_per_ip_hour(),
	resend_verification_per_email_hour: () =>
		m.admin_help_setting_resend_verification_per_email_hour(),
	password_reset_per_email_hour: () => m.admin_help_setting_password_reset_per_email_hour(),
	unverified_account_ttl_days: () => m.admin_help_setting_unverified_account_ttl_days(),
	min_age: () => m.admin_help_setting_min_age(),
	inactive_account_years: () => m.admin_help_setting_inactive_account_years(),
	inactive_account_notice_days: () => m.admin_help_setting_inactive_account_notice_days(),
	ai_requests_per_minute: () => m.admin_help_setting_ai_requests_per_minute(),
	max_concurrent_transcriptions: () => m.admin_help_setting_max_concurrent_transcriptions(),
	max_audio_seconds: () => m.admin_help_setting_max_audio_seconds(),
	audio_duration_tolerance_seconds: () => m.admin_help_setting_audio_duration_tolerance_seconds(),
	max_audio_mb: () => m.admin_help_setting_max_audio_mb(),
	max_text_chars: () => m.admin_help_setting_max_text_chars(),
	max_image_mb: () => m.admin_help_setting_max_image_mb(),
	max_sync_doc_kb: () => m.admin_help_setting_max_sync_doc_kb(),
	maintenance: () => m.admin_help_setting_maintenance(),
	flagged_ops_alert_per_day: () => m.admin_help_setting_flagged_ops_alert_per_day(),
	support_email: () => m.admin_help_setting_support_email(),
	oauth_authorize_per_ip_minute: () => m.admin_help_setting_oauth_authorize_per_ip_minute(),
	oauth_token_failures_per_15min: () => m.admin_help_setting_oauth_token_failures_per_15min()
});

const UNITS: Readonly<Record<string, () => string>> = Object.freeze({
	min_balance_to_operate: () => m.admin_help_unit_micro(),
	max_debt: () => m.admin_help_unit_micro(),
	daily_cap_no_purchase: () => m.admin_help_unit_micro(),
	hold_ttl_seconds: () => m.admin_help_unit_seconds(),
	global_daily_free_cost_brake_eur: () => m.admin_help_unit_cents(),
	openrouter_balance_alert_usd: () => m.admin_help_unit_microUsd(),
	model_price_change_alert_pct: () => m.admin_help_unit_ppm(),
	price_reference_window_days: () => m.admin_help_unit_days(),
	price_reference_min_samples: () => m.admin_help_unit_count(),
	app_import_max_kb: () => m.admin_help_unit_kb(),
	app_import_max_operations: () => m.admin_help_unit_count(),
	app_import_max_operation_cost_micro: () => m.admin_help_unit_micro(),
	app_import_max_margin_ppm: () => m.admin_help_unit_margin(),
	credits_per_eur_purchase: () => m.admin_help_unit_perEur(),
	credits_per_eur_usage: () => m.admin_help_unit_perEur(),
	fx_buffer_pct: () => m.admin_help_unit_ppm(),
	fx_stale_alert_days: () => m.admin_help_unit_days(),
	margin_global: () => m.admin_help_unit_margin(),
	provider_fee_pct_openrouter: () => m.admin_help_unit_ppm(),
	provider_fee_pct_mistral: () => m.admin_help_unit_ppm(),
	provider_fee_pct_gemini: () => m.admin_help_unit_ppm(),
	provider_fee_pct_openai: () => m.admin_help_unit_ppm(),
	voxtral_price_per_minute_usd: () => m.admin_help_unit_microUsd(),
	tts_gemini_price_per_1k_chars_usd: () => m.admin_help_unit_microUsd(),
	tts_openai_price_per_1k_chars_usd: () => m.admin_help_unit_microUsd(),
	welcome_credits: () => m.admin_help_unit_micro(),
	free_credits_expiry_days: () => m.admin_help_unit_days(),
	free_expiry_warning_days: () => m.admin_help_unit_days(),
	chars_per_token_estimate: () => m.admin_help_unit_count(),
	image_input_token_estimate: () => m.admin_help_unit_count(),
	idempotency_window_minutes: () => m.admin_help_unit_minutes(),
	registrations_per_ip_24h: () => m.admin_help_unit_count(),
	signup_attempts_per_ip_hour: () => m.admin_help_unit_count(),
	login_max_failures: () => m.admin_help_unit_count(),
	login_lock_minutes: () => m.admin_help_unit_minutes(),
	login_per_ip_15min: () => m.admin_help_unit_count(),
	resend_verification_per_ip_hour: () => m.admin_help_unit_count(),
	password_reset_per_ip_hour: () => m.admin_help_unit_count(),
	resend_verification_per_email_hour: () => m.admin_help_unit_count(),
	password_reset_per_email_hour: () => m.admin_help_unit_count(),
	unverified_account_ttl_days: () => m.admin_help_unit_days(),
	min_age: () => m.admin_help_unit_years(),
	inactive_account_years: () => m.admin_help_unit_years(),
	inactive_account_notice_days: () => m.admin_help_unit_days(),
	ai_requests_per_minute: () => m.admin_help_unit_count(),
	max_concurrent_transcriptions: () => m.admin_help_unit_count(),
	max_audio_seconds: () => m.admin_help_unit_seconds(),
	audio_duration_tolerance_seconds: () => m.admin_help_unit_seconds(),
	max_audio_mb: () => m.admin_help_unit_mb(),
	max_text_chars: () => m.admin_help_unit_count(),
	max_image_mb: () => m.admin_help_unit_mb(),
	max_sync_doc_kb: () => m.admin_help_unit_kb(),
	maintenance: () => m.admin_help_unit_maintenance(),
	flagged_ops_alert_per_day: () => m.admin_help_unit_count(),
	support_email: () => m.admin_help_unit_email(),
	oauth_authorize_per_ip_minute: () => m.admin_help_unit_count(),
	oauth_token_failures_per_15min: () => m.admin_help_unit_count()
});

const RANGES: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
	global_daily_free_cost_brake_eur: [100, 10000],
	registrations_per_ip_24h: [1, 20],
	signup_attempts_per_ip_hour: [1, 50],
	login_max_failures: [3, 50],
	login_lock_minutes: [1, 1440],
	login_per_ip_15min: [5, 500],
	resend_verification_per_ip_hour: [1, 50],
	password_reset_per_ip_hour: [1, 50],
	resend_verification_per_email_hour: [1, 50],
	password_reset_per_email_hour: [1, 50],
	ai_requests_per_minute: [1, 300],
	max_concurrent_transcriptions: [1, 10],
	oauth_authorize_per_ip_minute: [5, 200],
	oauth_token_failures_per_15min: [3, 50]
});

/** Parámetros sin valor recomendado: tarifas externas sin verificar, valores provisionales o sin un valor único (D2). */
const NO_RECOMMENDED: readonly string[] = Object.freeze([
	'provider_fee_pct_openrouter',
	'provider_fee_pct_mistral',
	'provider_fee_pct_gemini',
	'provider_fee_pct_openai',
	'voxtral_price_per_minute_usd',
	'tts_gemini_price_per_1k_chars_usd',
	'tts_openai_price_per_1k_chars_usd',
	'login_per_ip_15min',
	'resend_verification_per_ip_hour',
	'password_reset_per_ip_hour',
	'maintenance',
	'support_email'
]);

/** Claves con ayuda. */
export const HELPED_SETTINGS: readonly string[] = Object.freeze(Object.keys(PURPOSES));

/** Unidad y formato del parámetro: también es la línea visible bajo el campo. */
export function settingUnit(key: string): string {
	return UNITS[key]?.() ?? '';
}

/** Ayuda del parámetro; `defaultValue` es su valor por defecto en el producto, tal como se escribe en el campo. */
export function settingHelp(key: string, defaultValue: string): HelpContent {
	const range = RANGES[key];
	const unit = settingUnit(key);
	const recommended = defaultValue !== '' && !NO_RECOMMENDED.includes(key);
	return {
		purpose: PURPOSES[key]?.() ?? '',
		example:
			range === undefined
				? unit
				: m.admin_help_setting_range({ unit, min: String(range[0]), max: String(range[1]) }),
		effects: m.admin_help_setting_effects(),
		recommended: recommended ? m.admin_help_setting_recommended({ value: defaultValue }) : undefined
	};
}
