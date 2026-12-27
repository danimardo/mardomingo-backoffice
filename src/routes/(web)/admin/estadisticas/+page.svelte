<script lang="ts">
	import FieldHelp from '$lib/components/ui/FieldHelp.svelte';
	import * as figureHelp from '$lib/help/admin-figures';
	import * as reportHelp from '$lib/help/admin-reports';
	// W45 · `/admin/estadisticas`: estadísticas de un periodo con filtro GET (T319; BE-FR-54). Lo que no tiene datos se muestra como
	// «sin datos», nunca como cero. Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import BarChart from '$lib/components/ui/BarChart.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import RangeShortcuts from '$lib/components/ui/RangeShortcuts.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import ChartContainer from '$lib/components/ui/ChartContainer.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import { formatCredits, formatEuros } from '$lib/components/payments/format';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import DataTable from '$lib/components/ui/DataTable.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function euros(cents: number | null): string {
		return cents === null ? m.admin_stats_no_data() : formatEuros(cents, ADMIN_FORMAT_TAG);
	}

	const weekColumns = [
		{ key: 'week', label: m.admin_stats_week() },
		{ key: 'downloads', label: m.admin_stats_stage_downloads(), align: 'end' as const },
		{ key: 'signups', label: m.admin_stats_stage_signups(), align: 'end' as const },
		{ key: 'verified', label: m.admin_stats_stage_verified(), align: 'end' as const },
		{ key: 'login', label: m.admin_stats_stage_first_login(), align: 'end' as const },
		{ key: 'operation', label: m.admin_stats_stage_first_operation(), align: 'end' as const }
	];
	const stageLabels: Record<string, string> = {
		descargas: m.admin_stats_stage_downloads(),
		altas: m.admin_stats_stage_signups(),
		verificadas: m.admin_stats_stage_verified(),
		primer_login: m.admin_stats_stage_first_login(),
		primera_operacion: m.admin_stats_stage_first_operation()
	};
	const countText = (value: number | null | undefined): string =>
		String(value ?? m.admin_stats_no_data());
	const weekRows = $derived(
		(data.stats?.funnelWeeks ?? []).map((row) => [
			row.week,
			countText(row.counts.descargas),
			countText(row.counts.altas),
			countText(row.counts.verificadas),
			countText(row.counts.primer_login),
			countText(row.counts.primera_operacion)
		])
	);
	const groupColumns = $derived([
		{ key: 'key', label: m.admin_stats_group_key(), ...data.stats?.groupHeaders.grupo },
		{
			key: 'operations',
			label: m.admin_stats_group_operations(),
			align: 'end' as const,
			...data.stats?.groupHeaders.operaciones
		},
		{
			key: 'cost',
			label: m.admin_stats_group_cost(),
			align: 'end' as const,
			...data.stats?.groupHeaders.coste
		},
		{ key: 'unconverted', label: m.admin_stats_group_unconverted(), align: 'end' as const }
	]);
	const presetLabels = {
		last7: m.admin_stats_range_last7,
		last30: m.admin_stats_range_last30,
		last90: m.admin_stats_range_last90,
		thisMonth: m.admin_stats_range_this_month,
		previousMonth: m.admin_stats_range_previous_month
	};
	const presetItems = $derived(
		data.presets.map((preset) => ({
			label: presetLabels[preset.key](),
			href: preset.href,
			current: preset.current
		}))
	);
	const revenuePoints = $derived(
		(data.stats?.days ?? []).map((day) => ({
			label: day.day,
			value: day.revenueEurCents === null ? null : day.revenueEurCents / 100
		}))
	);
	const costPoints = $derived(
		(data.stats?.days ?? []).map((day) => ({
			label: day.day,
			value: day.costEurCents === null ? null : day.costEurCents / 100
		}))
	);
	const groupHrefFor = (page: number): string =>
		data.stats?.groupPagination.pageHrefs[page - 1] ?? '';
	const groupPoints = $derived(
		(data.stats?.groups ?? []).map((group) => ({
			label: group.key,
			value: group.costEurCents === null ? null : group.costEurCents / 100
		}))
	);
	const groupRows = $derived(
		(data.stats?.groups ?? []).map((group) => [
			group.key,
			String(group.operations),
			euros(group.costEurCents),
			String(group.unconverted)
		])
	);
</script>

<svelte:head>
	<title>{m.admin_stats_title()}</title>
</svelte:head>

<PageHeader title={m.admin_stats_title()} description={m.admin_stats_intro()} />

<Card>
	<div class="presets">
		<RangeShortcuts label={m.admin_stats_range_label()} items={presetItems} />
	</div>
	<form method="GET" action={resolve('/admin/estadisticas')}>
		<FormGrid>
			<div data-span="3">
				<TextField
					id="desde"
					help={reportHelp.fromHelp()}
					name="desde"
					label={m.admin_billing_from()}
					value={data.desde}
					type="date"
				/>
			</div>
			<div data-span="3">
				<TextField
					id="hasta"
					help={reportHelp.toHelp()}
					name="hasta"
					label={m.admin_billing_to()}
					value={data.hasta}
					type="date"
				/>
			</div>
			<div data-span="3">
				<TextField
					id="app"
					help={reportHelp.statsAppHelp()}
					name="app"
					label={m.admin_stats_app_filter()}
					value={data.app}
				/>
			</div>
			<div data-span="3">
				<TextField
					id="operacion"
					help={reportHelp.statsOperationHelp()}
					name="operacion"
					label={m.admin_stats_operation_filter()}
					value={data.operacion}
				/>
			</div>
			<div data-span="3">
				<Select
					id="agrupacion"
					help={reportHelp.statsGroupingHelp()}
					name="agrupacion"
					label={m.admin_stats_grouping()}
					value={data.agrupacion}
					options={[
						{ value: 'dia', label: m.admin_stats_group_day() },
						{ value: 'app', label: m.admin_stats_group_app() },
						{ value: 'operacion', label: m.admin_stats_group_operation() },
						{ value: 'usuario', label: m.admin_stats_group_user() }
					]}
				/>
			</div>
			<div data-span="3">
				<Select
					id="embudo"
					help={reportHelp.statsFunnelHelp()}
					name="embudo"
					label={m.admin_stats_funnel_mode()}
					value={data.embudo}
					options={[
						{ value: 'semanal', label: m.admin_stats_funnel_weekly() },
						{ value: 'acumulado', label: m.admin_stats_funnel_cumulative() }
					]}
				/>
			</div>
			<p>{m.admin_stats_filter_note()}</p>
			<div data-actions>
				<Button type="submit" variant="primary">{m.admin_billing_filter()}</Button>
			</div>
		</FormGrid>
	</form>
</Card>

{#if data.stats === null}
	<EmptyState variant="empty" title={m.admin_billing_no_period()} />
{:else}
	<Card id="ingresos-costes" title={m.admin_stats_money()}>
		<dl>
			<div>
				<dt>{m.admin_stats_revenue()}</dt>
				<dd>{euros(data.stats.revenueEurCents)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_cost()}</dt>
				<dd>{euros(data.stats.costEurCents)}</dd>
			</div>
			<div>
				<dt>
					{m.admin_stats_margin()}
					<FieldHelp id="margen" subject={m.admin_stats_margin()} help={figureHelp.marginHelp()} />
				</dt>
				<dd>{euros(data.stats.marginEurCents)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_cancellation_cost()}</dt>
				<dd>{euros(data.stats.cancellationCostEurCents)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_real_purchases()}</dt>
				<dd>{data.stats.realPurchases}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_simulated_purchases()}</dt>
				<dd>{data.stats.simulatedPurchases}</dd>
			</div>
		</dl>
	</Card>

	<Card id="perdidas" title={m.admin_stats_losses()}>
		<dl>
			<div>
				<dt>
					{m.admin_stats_absorbed_debt()}
					<FieldHelp
						id="absorbido-deuda"
						subject={m.admin_stats_absorbed_debt()}
						help={figureHelp.absorbedDebtHelp()}
					/>
				</dt>
				<dd>{formatCredits(data.stats.absorbedDebtMicro, ADMIN_FORMAT_TAG)}</dd>
			</div>
			<div>
				<dt>
					{m.admin_stats_absorbed_replay()}
					<FieldHelp
						id="absorbido-repeticiones"
						subject={m.admin_stats_absorbed_replay()}
						help={figureHelp.absorbedReplayHelp()}
					/>
				</dt>
				<dd>{formatCredits(data.stats.absorbedReplayMicro, ADMIN_FORMAT_TAG)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_absorbed_limit()}</dt>
				<dd>{formatCredits(data.stats.absorbedLimitMicro, ADMIN_FORMAT_TAG)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_forfeited()}</dt>
				<dd>{formatCredits(data.stats.forfeitedMicro, ADMIN_FORMAT_TAG)}</dd>
			</div>
		</dl>
	</Card>

	<Card id="invitaciones" title={m.admin_invitations_title()}>
		<dl>
			<div>
				<dt>{m.admin_stats_gifted()}</dt>
				<dd>{formatCredits(data.stats.giftedMicro, ADMIN_FORMAT_TAG)}</dd>
			</div>
			<div>
				<dt>{m.admin_stats_invitation_signups()}</dt>
				<dd>{data.stats.invitationSignups}</dd>
			</div>
		</dl>
	</Card>

	<Card id="embudo-resumen" title={m.admin_stats_funnel()} help={figureHelp.funnelHelp()}>
		<p>{m.admin_stats_downloads_pending()}</p>
		<ul>
			{#each data.stats.funnel as step (step.stage)}
				<li>{stageLabels[step.stage] ?? step.stage}: {step.count ?? m.admin_stats_no_data()}</li>
			{/each}
		</ul>
		<p>{m.admin_stats_active_users({ count: String(data.stats.activeUsers) })}</p>
	</Card>

	<Card id="embudo-semanas" title={m.admin_stats_funnel_weeks_heading()}>
		<DataTable
			caption={m.admin_stats_funnel_weeks_heading()}
			hideCaption
			columns={weekColumns}
			rows={weekRows}
		/>
		{#if data.stats.funnelWeeks.length === 0}<p>{m.admin_stats_no_data()}</p>{/if}
	</Card>

	{#if data.stats.groups.length > 0}
		<Card id="por-grupo" title={m.admin_stats_groups_heading()}>
			<ChartContainer
				formatTag={ADMIN_FORMAT_TAG}
				title={m.admin_stats_chart_group_cost()}
				period={`${data.desde} – ${data.hasta}`}
				unit={m.admin_stats_unit_euros()}
				validity={m.admin_stats_validity()}
				points={groupPoints}
				labelHeading={m.admin_stats_group_key()}
				collapsible
			>
				<BarChart formatTag={ADMIN_FORMAT_TAG} points={groupPoints} orientation="horizontal" />
			</ChartContainer>
			<DataTable
				caption={m.admin_stats_groups_heading()}
				hideCaption
				columns={groupColumns}
				rows={groupRows}
			/>
			<Pagination
				current={data.stats.groupPagination.page}
				total={data.stats.groupPagination.pages}
				hrefFor={groupHrefFor}
			/>
		</Card>
	{/if}

	<Card id="serie-diaria" title={m.admin_stats_daily()}>
		<div class="charts">
			<ChartContainer
				formatTag={ADMIN_FORMAT_TAG}
				title={m.admin_stats_chart_revenue()}
				period={`${data.desde} – ${data.hasta}`}
				unit={m.admin_stats_unit_euros()}
				validity={m.admin_stats_validity()}
				points={revenuePoints}
				collapsible
			>
				<BarChart formatTag={ADMIN_FORMAT_TAG} points={revenuePoints} />
			</ChartContainer>
			<ChartContainer
				formatTag={ADMIN_FORMAT_TAG}
				title={m.admin_stats_chart_cost()}
				period={`${data.desde} – ${data.hasta}`}
				unit={m.admin_stats_unit_euros()}
				validity={m.admin_stats_validity()}
				points={costPoints}
				collapsible
			>
				<BarChart formatTag={ADMIN_FORMAT_TAG} points={costPoints} tone="secondary" />
			</ChartContainer>
		</div>
	</Card>

	{#if data.stats.unconvertedOperations > 0}
		<p>{m.admin_billing_unconverted({ count: String(data.stats.unconvertedOperations) })}</p>
	{/if}
{/if}

<style>
	.presets {
		margin-block-end: var(--space-4);
	}

	.charts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: var(--space-6);
		align-items: start;
	}

	dl {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
		gap: var(--space-4);
		margin: 0;
	}

	dt {
		grid-row: 1;
		color: var(--text-muted);
		font-size: var(--font-size-sm);
	}

	dd {
		margin: 0;
		font-size: var(--font-size-xl);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
