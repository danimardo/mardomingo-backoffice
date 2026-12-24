// W45 · `/admin/estadisticas` (contracts/web-routes.md W45; BE-FR-54; T319). Estadísticas de un periodo con filtro GET (`desde`, `hasta`).
// Solo lectura, compuesta desde las API públicas de `payments`, `ai`, `credits`, `accounts` y `pricing`. Lo que todavía no tiene datos
// (descargas, hasta L14) se muestra como «sin datos», nunca como cero. Requiere rol de administrador.
import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { getComposition } from '$lib/server/composition.cache';
import {
	accessFor,
	activeUsersBetween,
	firstLoginsBetween,
	invitationSignupsBetween,
	signupsBetween
} from '$lib/server/features/accounts';
import { firstOperationsBetween, operationStatsBetween } from '$lib/server/features/ai';
import { forfeitsBetween, giftsBetween } from '$lib/server/features/credits';
import { usdEurPpmOf } from '$lib/server/features/pricing';
import {
	releaseDownloadsBetween,
	statsForPeriod,
	type FunnelMode,
	type StatsGrouping
} from '$lib/server/features/stats';
import { toCivilDate, toEpochMs } from '$lib/shared/time';
import { addDays, civilDateOf, madridPeriodBounds } from '$lib/shared/dates';
import { daysOfRange, rangePresets } from '$lib/shared/date-ranges';
import { pageNumber } from '$lib/shared/paging';
import { ariaSortOf, pageHref, sortHref, sortOf } from '$lib/shared/sorting';
import type { PageServerLoad } from './$types';

const DEFAULT_PERIOD_DAYS = 30;

const GROUPINGS = Object.freeze([
	'dia',
	'app',
	'operacion',
	'usuario'
] as const satisfies readonly StatsGrouping[]);

/** Agrupación pedida en la query; un valor que no está en la lista vuelve a `dia`, como en el resto del panel. */
function groupingOf(value: string | null): StatsGrouping {
	const found = GROUPINGS.find((grouping) => grouping === value);
	return found ?? 'dia';
}

const EMBUDOS = Object.freeze(['semanal', 'acumulado'] as const satisfies readonly FunnelMode[]);

/** Modo del embudo pedido; un valor que no está en la lista vuelve a `semanal`. */
function embudoOf(value: string | null): FunnelMode {
	return EMBUDOS.find((mode) => mode === value) ?? 'semanal';
}

/** La tabla por grupo se ordena y pagina aparte, con sus propias claves en la URL (BE-FR-116). */
const GROUP_KEYS = Object.freeze({ column: 'gcol', order: 'gord', page: 'gpag' });
const GROUP_COLUMNS = Object.freeze(['grupo', 'operaciones', 'coste'] as const);
const GROUP_PAGE_SIZE = 20;

function bounds(desde: string, hasta: string): { fromMs: number; toMs: number } | null {
	return madridPeriodBounds(desde, hasta);
}

export const load: PageServerLoad = ({ locals, url, setHeaders }) => {
	const access = accessFor(locals.user, 'admin');
	if (access.kind === 'anonymous' || access.kind === 'blocked' || access.kind === 'unverified') {
		const login = resolve('/login');
		redirect(303, login);
	}
	if (access.kind !== 'allow') error(403);
	setHeaders({ 'cache-control': 'private, no-store' });

	let desde = url.searchParams.get('desde') ?? '';
	let hasta = url.searchParams.get('hasta') ?? '';
	// Sin periodo, los últimos 30 días de Madrid, hoy incluido. Un periodo a medias o mal escrito conserva el aviso.
	if (desde === '' && hasta === '') {
		hasta = civilDateOf(toEpochMs(Date.now()));
		desde = addDays(toCivilDate(hasta), -(DEFAULT_PERIOD_DAYS - 1));
	}
	const app = url.searchParams.get('app') ?? '';
	const operacion = url.searchParams.get('operacion') ?? '';
	const agrupacion = groupingOf(url.searchParams.get('agrupacion'));
	const embudo = embudoOf(url.searchParams.get('embudo'));
	// BE-FR-114: rangos de un clic que conservan el resto de filtros.
	const path = resolve('/admin/estadisticas');
	const presets = rangePresets(civilDateOf(toEpochMs(Date.now()))).map((preset) => {
		const params = new URLSearchParams(url.searchParams);
		params.set('desde', preset.desde);
		params.set('hasta', preset.hasta);
		params.delete(GROUP_KEYS.page);
		return {
			key: preset.key,
			href: `${path}?${params.toString()}`,
			current: preset.desde === desde && preset.hasta === hasta
		};
	});
	const period = bounds(desde, hasta);
	if (period === null)
		return { desde, hasta, app, operacion, agrupacion, embudo, presets, stats: null };

	const composition = getComposition();
	const stats = statsForPeriod(
		{
			paymentFacts: (p) => composition.payments.paymentFactsBetween(p),
			operationFacts: (p) => operationStatsBetween(composition.db, p),
			forfeits: (p) => forfeitsBetween(composition.db, p),
			gifts: (p) => giftsBetween(composition.db, p),
			invitationSignups: (p) => invitationSignupsBetween(composition.db, p),
			signups: (p) => signupsBetween(composition.db, p),
			firstLogins: (p) => firstLoginsBetween(composition.db, p),
			activeUsers: (p) => activeUsersBetween(composition.db, p),
			usdEurPpmOf: (id) => usdEurPpmOf(composition.pricing, id),
			firstOperations: (p) => firstOperationsBetween(composition.db, p),
			downloads: () =>
				releaseDownloadsBetween(composition.db, {
					fromDay: toCivilDate(desde),
					toDay: toCivilDate(hasta)
				})
		},
		period,
		{
			grouping: agrupacion,
			embudo,
			appId: app === '' ? undefined : app,
			operationKey: operacion === '' ? undefined : operacion
		}
	);
	const sort = sortOf(
		url.searchParams,
		GROUP_COLUMNS,
		{ column: 'grupo', order: 'asc' },
		GROUP_KEYS
	);
	const sign = sort.order === 'asc' ? 1 : -1;
	const sortedGroups = [...stats.groups].sort((a, b) => {
		const difference =
			sort.column === 'operaciones'
				? a.operations - b.operations
				: sort.column === 'coste'
					? (a.costEurCents ?? -1) - (b.costEurCents ?? -1)
					: 0;
		return sign * (difference || a.key.localeCompare(b.key, 'es'));
	});
	const groupPages = Math.max(1, Math.ceil(sortedGroups.length / GROUP_PAGE_SIZE));
	const groupPage = Math.min(pageNumber(url.searchParams.get(GROUP_KEYS.page)), groupPages);
	const header = (column: (typeof GROUP_COLUMNS)[number]) => ({
		sortHref: `${sortHref(path, url.searchParams, sort, column, column === 'grupo' ? 'asc' : 'desc', GROUP_KEYS)}#por-grupo`,
		sort: ariaSortOf(sort, column)
	});
	const byDay = new Map(stats.days.map((day) => [day.day, day]));
	// Con `period` válido los dos extremos ya son días civiles.
	const allDays = daysOfRange(toCivilDate(desde), toCivilDate(hasta));

	return {
		desde,
		hasta,
		app,
		operacion,
		agrupacion,
		embudo,
		presets,
		stats: {
			groupHeaders: {
				grupo: header('grupo'),
				operaciones: header('operaciones'),
				coste: header('coste')
			},
			groupPagination: {
				page: groupPage,
				pages: groupPages,
				pageHrefs: Array.from(
					{ length: groupPages },
					(_, index) => `${pageHref(path, url.searchParams, index + 1, GROUP_KEYS.page)}#por-grupo`
				)
			},
			funnelWeeks: stats.funnelWeeks.map((row) => ({ week: row.week, counts: row.counts })),
			groups: sortedGroups
				.slice((groupPage - 1) * GROUP_PAGE_SIZE, groupPage * GROUP_PAGE_SIZE)
				.map((group) => ({
					key: group.key,
					operations: group.operations,
					costEurCents: group.costEurCents,
					unconverted: group.unconverted
				})),
			revenueEurCents: stats.totals.revenueEurCents,
			costEurCents: stats.totals.costEurCents,
			marginEurCents: stats.totals.marginEurCents,
			cancellationCostEurCents: stats.totals.cancellationCostEurCents,
			realPurchases: stats.totals.realPurchases,
			simulatedPurchases: stats.totals.simulatedPurchases,
			unconvertedOperations: stats.totals.unconvertedOperations,
			absorbedDebtMicro: stats.totals.absorbedDebtMicro,
			absorbedReplayMicro: stats.totals.absorbedReplayMicro,
			absorbedLimitMicro: stats.totals.absorbedLimitMicro,
			forfeitedMicro: stats.totals.forfeitedMicro,
			giftedMicro: stats.totals.giftedMicro,
			invitationSignups: stats.totals.invitationSignups,
			activeUsers: stats.totals.activeUsers,
			signupsByApp: [...stats.totals.signupsByApp.entries()],
			firstLoginsByApp: [...stats.totals.firstLoginsByApp.entries()],
			funnel: stats.totals.funnel,
			downloads: stats.totals.downloads,
			// Todos los días del rango: un día sin datos se muestra como tal, no desaparece.
			days: (allDays ?? stats.days.map((day) => day.day)).map((day) => ({
				day,
				revenueEurCents: byDay.get(day)?.revenueEurCents ?? null,
				costEurCents: byDay.get(day)?.costEurCents ?? null
			}))
		}
	};
};
