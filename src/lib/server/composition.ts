// Composición de la aplicación (ARCHITECTURE.md §5): se construye una vez en `init`, con la configuración ya
// validada y el logger raíz. Las funcionalidades reciben sus dependencias por parámetro; nadie importa estado
// global salvo el contenedor de `composition.cache.ts`. Aquí se eligen los adaptadores según el entorno (T038):
// en `APP_ENV=test` el email va al _outbox_ de ficheros y, si hay simulador, a su URL; el captcha, a su simulador.
import { createSharpImageProcessor } from '$lib/server/adapters/image/sharp';
import type Database from 'better-sqlite3';
import type { RequestEvent } from '@sveltejs/kit';
import { createSystemClock, type Clock } from './adapters/clock/clock';
import { createFakeEmailSender } from './adapters/resend/fake-sender';
import type { EmailSender } from './adapters/resend/email-sender';
import { createResendSender } from './adapters/resend/resend-sender';
import { withOutbox } from './adapters/resend/outbox';
import { REGISTER_CAPTCHA_ACTION } from '$lib/shared/captcha';
import { createTurnstileVerifier } from './adapters/turnstile/turnstile-verifier';
import { createEcbFxSource } from './adapters/ecb/ecb-fx-source';
import { createEcbReferenceRates } from './adapters/ecb/ecb-reference-rates';
import { createFakeInvoicing } from './adapters/invoicing/fake';
import { createNoneInvoicing } from './adapters/invoicing/none';
import type { InvoicingProvider } from './adapters/invoicing/provider';
import { createInvoicingService, type InvoicingService } from './features/invoicing';
import { createPaymentsService, type PaymentsService } from './features/payments';
import { createPrivacy, type Privacy } from './features/privacy';
import type { AnnouncementsAdminDeps } from './features/apps';
import type { BrakeReleaseDeps } from './features/protections';
import { getSetting } from './features/apps';
import { findActiveAppBySlug } from './features/apps';
import { priceSamplesBetween } from './features/ai';
import { manualPriceFor, savePriceReference } from './features/pricing';
import { RELEASE_SOURCES } from './features/stats/config';
import { fetchPublicReleases } from './adapters/github/releases';
import type { StatsTasksDeps } from './features/stats';
import type { PublishDeps as LegalPublishDeps } from './features/legal';
import { createFakePaymentsProvider } from './adapters/payments/fake';
import { createSimulatedProvider } from './adapters/payments/simulated';
import type { PaymentsProvider } from './adapters/payments/provider';
import { createOpenRouterGateway } from './adapters/openrouter/openrouter';
import type { CaptchaVerifier } from './adapters/turnstile/captcha-verifier';
import { createAccounts, type Accounts, type AdminUsersDeps } from './features/accounts';
import type { AiDeps } from './features/ai';
import type { MediaDeps } from './features/ai/media';
import type { SpeechDeps } from './features/ai/speech';
import { createMistralTranscriber } from './adapters/mistral/transcriber';
import { createFakeSynthesizer } from './adapters/speech/fake';
import { createGeminiTts, GEMINI_ENDPOINT } from './adapters/gemini-tts/synthesizer';
import { createOpenAiTts, OPENAI_ENDPOINT } from './adapters/openai-tts/synthesizer';
import { createFfprobe } from './adapters/ffprobe/prober';
import { createFfmpeg } from './adapters/ffmpeg/converter';
import { tmpdir } from 'node:os';
import type { AuditDeps } from './features/audit';
import type { SyncDeps } from './features/sync';
import { supportEmail, type AppsDeps } from './features/apps';
import { createCredits, type Credits } from './features/credits';
import { createProtectionsRuntime } from './features/protections';
import { type CurrencyRatesDeps, type PricingDeps } from './features/pricing';
import type { LegalDeps } from './features/legal';
import type { AlertDeps, NotificationsDeps } from './features/notifications';
import { TURNSTILE_TEST_KEY, type Env } from './config/env-schema';
import { openDatabase, type Db } from './db/client';
import type { Logger } from './logging/logger';
import { createIdGenerator, type IdGenerator } from './shared/ids';

const TURNSTILE_ENDPOINT = 'https://challenges.cloudflare.com';
const OUTBOX_DIR = '.outbox';
const ECB_ENDPOINT = 'https://data-api.ecb.europa.eu';
const OPENROUTER_ENDPOINT = 'https://openrouter.ai';
const MISTRAL_ENDPOINT = 'https://api.mistral.ai';

export interface Composition {
	readonly config: Env;
	readonly logger: Logger;
	readonly clock: Clock;
	readonly ids: IdGenerator;
	readonly db: Db;
	readonly sqlite: Database.Database;
	readonly accounts: Accounts;
	readonly apps: AppsDeps;
	readonly legal: LegalDeps;
	readonly sync: SyncDeps;
	readonly credits: Credits;
	readonly pricing: PricingDeps;
	/** Tipos orientativos del BCE; no intervienen en ningún cobro (BE-FR-122). */
	readonly currencyRates: CurrencyRatesDeps;
	readonly paymentsProvider: PaymentsProvider;
	readonly invoicingProvider: InvoicingProvider;
	readonly invoicing: InvoicingService;
	readonly payments: PaymentsService;
	readonly privacy: Privacy;
	readonly adminUsers: AdminUsersDeps;
	readonly adminAnnouncements: AnnouncementsAdminDeps;
	readonly brake: BrakeReleaseDeps;
	readonly statsTasks: StatsTasksDeps;
	readonly legalPublish: LegalPublishDeps;
	readonly notifications: NotificationsDeps;
	readonly ai: AiDeps;
	readonly media: MediaDeps;
	readonly speech: SpeechDeps;
	close(): void;
}

export interface CompositionOptions {
	/** Solo en la web: permite a Better Auth escribir la cookie de sesión desde las actions. */
	readonly requestEvent?: () => RequestEvent;
}

function emailSenderFor(config: Env, clock: Clock): EmailSender {
	if (config.APP_ENV !== 'test') {
		return createResendSender({ apiKey: config.RESEND_API_KEY, from: config.EMAIL_FROM });
	}
	const inner =
		config.MOCK_RESEND_URL === undefined
			? createFakeEmailSender()
			: createResendSender({
					apiKey: config.RESEND_API_KEY === '' ? 're_test' : config.RESEND_API_KEY,
					from: config.EMAIL_FROM,
					baseUrl: config.MOCK_RESEND_URL
				});
	return withOutbox(inner, { dir: OUTBOX_DIR, now: () => clock.now() });
}

/**
 * Con Cloudflare real y un secreto de verdad, la respuesta debe traer el host web y la acción del registro (C-25). Con el
 * simulador o con las claves de prueba de Cloudflare (que responden `hostname: example.com`) no se comprueban: no protegen nada.
 */
function captchaFor(config: Env): CaptchaVerifier {
	const strict =
		config.MOCK_TURNSTILE_URL === undefined && !TURNSTILE_TEST_KEY.test(config.TURNSTILE_SECRET);
	return createTurnstileVerifier({
		secret: config.TURNSTILE_SECRET,
		endpoint: config.MOCK_TURNSTILE_URL ?? TURNSTILE_ENDPOINT,
		...(strict
			? {
					expectedHostname: new URL(config.PUBLIC_WEB_URL).hostname,
					expectedAction: REGISTER_CAPTCHA_ACTION
				}
			: {})
	});
}

export function createComposition(
	config: Env,
	logger: Logger,
	options: CompositionOptions = {}
): Composition {
	const { sqlite, db } = openDatabase(config.DATABASE_PATH);
	const clock = createSystemClock();
	const ids = createIdGenerator();

	const apps: AppsDeps = { db, logger, clock, ids };
	const legal: LegalDeps = { db, logger, ids };
	const sync: SyncDeps = { db, clock, logger, apps, audit: { clock, ids, logger } };
	const credits = createCredits({
		db,
		logger,
		clock,
		ids,
		apps,
		auditDeps: { clock, ids, logger }
	});
	const sender = emailSenderFor(config, clock);
	const notifications: NotificationsDeps = {
		sender,
		logger,
		supportEmail: () => supportEmail(apps)
	};
	const accounts = createAccounts({
		db,
		logger,
		clock,
		ids,
		captcha: captchaFor(config),
		images: createSharpImageProcessor(),
		notifications,
		apps,
		legal,
		credits,
		emailHashKey: config.EMAIL_HASH_KEY,
		adminEmail: config.ADMIN_EMAIL ?? null,
		authSecret: config.BETTER_AUTH_SECRET,
		publicWebUrl: config.PUBLIC_WEB_URL,
		...(options.requestEvent === undefined ? {} : { requestEvent: options.requestEvent })
	});

	const auditDeps: AuditDeps = { clock, ids, logger };
	const alerts: AlertDeps = {
		db,
		logger,
		clock,
		sender,
		adminEmail: () => config.ADMIN_EMAIL ?? null,
		supportEmail: () => supportEmail(apps)
	};
	// Proveedores de pagos y de facturación (BE-FR-24, BE-FR-75; T230, T231). Lo que no existe en la v4 falla al arrancar.
	if (config.PAYMENTS_PROVIDER !== 'simulated') {
		throw new Error('PAYMENTS_PROVIDER=stripe no está implementado en la v4 (BE-FR-29)');
	}
	if (config.INVOICING_PROVIDER === 'fake' && config.APP_ENV !== 'test') {
		throw new Error('INVOICING_PROVIDER=fake solo se admite con APP_ENV=test');
	}
	const paymentsProvider: PaymentsProvider =
		config.APP_ENV === 'test' ? createFakePaymentsProvider() : createSimulatedProvider();
	const invoicingProvider: InvoicingProvider =
		config.INVOICING_PROVIDER === 'fake' ? createFakeInvoicing() : createNoneInvoicing();
	const pricing: PricingDeps = {
		db,
		logger,
		clock,
		ids,
		apps,
		audit: auditDeps,
		alerts,
		fxSource: createEcbFxSource({ endpoint: config.MOCK_BCE_URL ?? ECB_ENDPOINT })
	};
	const currencyRates: CurrencyRatesDeps = {
		db,
		logger,
		clock,
		source: createEcbReferenceRates({ endpoint: config.MOCK_BCE_URL ?? ECB_ENDPOINT })
	};
	const ai: AiDeps = {
		db,
		notifications,
		protections: createProtectionsRuntime(),
		logger,
		clock,
		ids,
		apps,
		credits,
		pricing,
		alerts,
		gateway: createOpenRouterGateway({
			baseUrl: config.MOCK_OPENROUTER_URL ?? OPENROUTER_ENDPOINT,
			apiKey: config.OPENROUTER_API_KEY
		})
	};

	const invoicing = createInvoicingService({ db, logger, clock, ids, provider: invoicingProvider });
	const payments = createPaymentsService({
		db,
		logger,
		clock,
		ids,
		appEnv: config.APP_ENV,
		apps,
		provider: paymentsProvider,
		credits,
		invoicing,
		legal,
		auditDeps
	});

	const privacy = createPrivacy({
		db,
		logger,
		clock,
		apps,
		accounts,
		credits,
		sync,
		legal,
		invoicing,
		payments,
		notifications,
		publicWebUrl: config.PUBLIC_WEB_URL
	});

	const adminUsers: AdminUsersDeps = {
		db,
		logger,
		clock,
		ids,
		audit: auditDeps
	};

	const adminAnnouncements: AnnouncementsAdminDeps = {
		db,
		logger,
		clock,
		ids,
		audit: auditDeps
	};

	const brake: BrakeReleaseDeps = { db, clock, logger, audit: auditDeps };

	const legalPublish: LegalPublishDeps = { db, logger, clock, ids, audit: auditDeps };

	const statsTasks: StatsTasksDeps = {
		db,
		logger,
		clock,
		releaseSources: RELEASE_SOURCES,
		appIdOfSlug: (slug) => findActiveAppBySlug(apps, slug)?.id ?? null,
		fetchReleases: fetchPublicReleases,
		priceSamples: (period) => priceSamplesBetween(db, period),
		manualPriceOf: (operationId) => manualPriceFor({ db }, operationId),
		savePriceReference: (input) => {
			savePriceReference({ db }, input);
		},
		priceWindowDays: () => Number(getSetting(apps, 'price_reference_window_days') ?? 30),
		priceMinSamples: () => Number(getSetting(apps, 'price_reference_min_samples') ?? 50)
	};

	const media: MediaDeps = {
		transcriber:
			config.MISTRAL_API_KEY === '' && config.MOCK_MISTRAL_URL === undefined
				? null
				: createMistralTranscriber({
						baseUrl: config.MOCK_MISTRAL_URL ?? MISTRAL_ENDPOINT,
						apiKey: config.MISTRAL_API_KEY === '' ? 'clave-de-prueba' : config.MISTRAL_API_KEY
					}),
		prober: createFfprobe(),
		converter: createFfmpeg(),
		tempRoot: tmpdir()
	};

	// Voz: en las pruebas, sin clave, el simulador (nunca se llama a un proveedor real); en los demás entornos, cada proveedor solo
	// existe si hay clave (spec 002, ADR 0012).
	const fakeSpeech = config.APP_ENV === 'test';
	const speech: SpeechDeps = {
		synthesizers: {
			gemini:
				config.GEMINI_API_KEY !== ''
					? createGeminiTts({ baseUrl: GEMINI_ENDPOINT, apiKey: config.GEMINI_API_KEY })
					: fakeSpeech
						? createFakeSynthesizer()
						: null,
			openai:
				config.OPENAI_API_KEY !== ''
					? createOpenAiTts({ baseUrl: OPENAI_ENDPOINT, apiKey: config.OPENAI_API_KEY })
					: fakeSpeech
						? createFakeSynthesizer()
						: null
		}
	};

	return {
		config,
		logger,
		clock,
		ids,
		db,
		sqlite,
		accounts,
		apps,
		legal,
		sync,
		credits,
		pricing,
		currencyRates,
		paymentsProvider,
		invoicingProvider,
		invoicing,
		payments,
		privacy,
		adminUsers,
		adminAnnouncements,
		brake,
		statsTasks,
		legalPublish,
		notifications,
		ai,
		media,
		speech,
		close: () => {
			sqlite.close();
		}
	};
}
