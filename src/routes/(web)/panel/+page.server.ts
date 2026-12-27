// `/panel` (contracts/web-routes.md W18; BE-FR-49.1, 49.7, 49.13). Resumen de la cuenta: saldo y su desglose, bolsas con su
// caducidad, estado de la bienvenida, aviso de saldo bajo, documentos legales pendientes y el correo de soporte. Requiere cuenta
// verificada: sin sesión, al inicio de sesión; sin verificar, a reenviar la verificación. No se guarda en caché.
// Los anuncios (BE-FR-85) y el equivalente en euros llegan con sus lecturas de otras funcionalidades (T260, T261).
import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import {
	accessFor,
	appsUsedBy,
	onboardingStateOf,
	reportDenial
} from '$lib/server/features/accounts';
import { activeAppsForPanel, announcementsForPanel, supportEmail } from '$lib/server/features/apps';
import { acceptDocuments, pendingAcceptancesOf } from '$lib/server/features/legal';
import { AppError } from '$lib/server/shared/errors';
import { clientIpOf } from '$lib/server/web/actions';
import { legalHrefOf } from '$lib/server/web/legal-page';
import { syncedAppIds } from '$lib/server/features/sync';
import { toEpochMs } from '$lib/shared/time';
import { balanceEurCentsOf } from '$lib/server/web/balance-eur';
import { currencyFormOf, currencyViewFor } from '$lib/server/web/currency';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies, locals, request, setHeaders, url }) => {
	const access = accessFor(locals.user, 'verified');
	reportDenial(locals.log, access);
	if (access.kind === 'anonymous' || access.kind === 'blocked') {
		const login = `${resolve('/login')}?redirectTo=${encodeURIComponent(url.pathname)}`;
		redirect(303, login);
	}
	if (access.kind === 'unverified') {
		const resend = resolve('/verificar/reenviar');
		redirect(303, resend);
	}
	setHeaders({ 'cache-control': 'private, no-store' });
	if (access.kind !== 'allow') {
		const login = resolve('/login');
		redirect(303, login);
	}

	const composition = getComposition();
	const userId = access.user.id;
	const balance = composition.credits.getBalance(userId);
	const welcome = composition.credits.welcomeOf(userId);
	const packs = composition.payments.packsForSale();
	const eurCents = balanceEurCentsOf(balance.totalMicro, packs);
	// Primeros pasos (BE-FR-129): cada paso sale de un dato que ya existe.
	const downloads = activeAppsForPanel(composition.apps, locals.locale).flatMap((app) =>
		app.downloadUrl === null ? [] : [app.downloadUrl]
	);
	const onboarding = onboardingStateOf({
		...composition.accounts.onboardingFacts(userId),
		usage: composition.credits.hasUsage(userId),
		purchase: composition.payments.hasCompletedPurchase(userId),
		downloadAvailable: downloads.length > 0,
		purchaseAvailable:
			packs.length > 0 && composition.payments.availability(access.user.role).canPurchase
	});
	// El saldo en euros, también en la moneda de la persona (BE-FR-122).
	const currency = currencyViewFor(composition.currencyRates, { cookies, request, locals });

	return {
		email: access.user.email,
		onboarding: onboarding.visible
			? {
					download: onboarding.download,
					appLogin: onboarding.appLogin,
					firstOperation: onboarding.firstOperation,
					purchase: onboarding.purchase,
					downloadUrl: downloads.length === 1 ? (downloads[0] ?? null) : null
				}
			: null,
		currencyForm: eurCents === null ? null : currencyFormOf(currency, url),
		balance: {
			eurCents,
			eurApprox: eurCents === null ? null : (currency.equivalence?.approx(eurCents) ?? null),
			totalMicro: balance.totalMicro,
			reservedMicro: balance.reservedMicro,
			availableMicro: balance.availableMicro,
			freeMicro: balance.freeMicro,
			paidMicro: balance.paidMicro,
			debtMicro: balance.debtMicro,
			nextFreeExpiry: balance.nextFreeExpiry
		},
		buckets: composition.credits.buckets(userId).map((bucket) => ({
			kind: bucket.kind,
			source: bucket.source,
			remainingMicro: bucket.remainingMicro,
			expiresOn: bucket.expiresOn,
			simulated: bucket.simulated
		})),
		welcome: { status: welcome === null ? ('none' as const) : ('granted' as const) },
		lowBalance: composition.credits.lowBalance(userId),
		pendingAcceptances: pendingAcceptancesOf(
			composition.db,
			userId,
			toEpochMs(composition.clock.now())
		).map((item) => ({
			document: item.document,
			version: item.version,
			url: legalHrefOf(item.document)
		})),
		announcements: announcementsForPanel(
			composition.apps,
			[
				...new Set([...appsUsedBy(composition.db, userId), ...syncedAppIds(composition.db, userId)])
			],
			toEpochMs(composition.clock.now()),
			locals.locale
		),
		supportEmail: supportEmail(composition.apps)
	};
};

const DOCUMENTS = Object.freeze(['terms', 'privacy', 'aup'] as const);

export const actions: Actions = {
	cerrarPrimerosPasos: ({ locals }) => {
		const access = accessFor(locals.user, 'verified');
		if (access.kind !== 'allow') {
			const login = resolve('/login');
			redirect(303, login);
		}
		getComposition().accounts.dismissOnboarding(access.user.id);
		const panel = resolve('/panel');
		redirect(303, panel);
	},
	aceptarDocumentos: async ({ request, locals, getClientAddress }) => {
		const access = accessFor(locals.user, 'verified');
		if (access.kind !== 'allow') {
			const login = resolve('/login');
			redirect(303, login);
		}
		const form = await request.formData();
		const accepted = form.getAll('documents').flatMap((value) => {
			if (typeof value !== 'string') return [];
			const [kind, version] = value.split(':');
			const document = DOCUMENTS.find((item) => item === kind);
			return document === undefined || version === undefined || version === ''
				? []
				: [{ document, version }];
		});
		if (accepted.length === 0) return fail(400, { errors: { documents: 'validation_invalid' } });

		const composition = getComposition();
		try {
			acceptDocuments(composition.legal, {
				userId: access.user.id,
				appId: null,
				ip: clientIpOf(getClientAddress),
				now: toEpochMs(composition.clock.now()),
				accepted,
				shownIn: locals.locale
			});
		} catch (error) {
			if (error instanceof AppError) return fail(409, { errors: { documents: error.code } });
			throw error;
		}
		const done = `${resolve('/panel')}?aviso=terms_accepted`;
		redirect(303, done);
	}
};
