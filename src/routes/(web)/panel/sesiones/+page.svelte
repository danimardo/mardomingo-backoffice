<script lang="ts">
	import * as cardHelp from '$lib/help/panel-cards';
	// W26 · `/panel/sesiones`: sesiones abiertas con fecha, último uso, dispositivo e IP aproximada. Cada sesión ajena tiene su
	// botón de cierre (un formulario POST, sin JavaScript). La sesión actual se marca como tal y no tiene botón.
	import { formatDate } from '$lib/format/dates';
	import * as m from '$lib/paraglide/messages.js';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import StatCard from '$lib/components/ui/StatCard.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>{m.sessions_title()}</title>
</svelte:head>

<PageHeader title={m.sessions_title()} description={m.sessions_hint()} />

{#if data.closed}
	<Banner level="info">{m.sessions_closed_notice()}</Banner>
{/if}
{#if data.allClosed}
	<Banner level="info">{m.sessions_all_closed_notice()}</Banner>
{/if}
{#if form?.errors.sessionId}
	<Banner level="critical">{m.sessions_close_error()}</Banner>
{/if}

{#if data.sessions.length === 0}
	<Card
		help={cardHelp.sessionsEmptyCardHelp()}
		helpId="sesiones-vacio"
		helpSubject={m.sessions_title()}
	>
		<EmptyState variant="empty" />
	</Card>
{:else}
	<ul class="sessions">
		{#each data.sessions as item, index (item.id)}
			{@const device = item.deviceName === '' ? m.sessions_device_unknown() : item.deviceName}
			<li>
				<Card help={cardHelp.sessionCardHelp()} helpId="sesion-{index}" helpSubject={device}>
					<div class="head">
						<h2>{device}</h2>
						{#if item.current}<Chip tone="ok">{m.sessions_this_one()}</Chip>{/if}
					</div>
					<div class="data">
						<StatCard
							label={m.sessions_col_created()}
							value={formatDate(item.createdOn, data.formatTag)}
						/>
						<StatCard
							label={m.sessions_col_used()}
							wrap
							value={item.lastUsedOn === null
								? m.sessions_never_used()
								: formatDate(item.lastUsedOn, data.formatTag)}
						/>
						<StatCard
							label={m.sessions_col_ip()}
							wrap
							value={item.approxIp === '' ? m.sessions_ip_unknown() : item.approxIp}
						/>
					</div>
					{#if !item.current}
						<form method="POST" action="?/cerrar">
							<input type="hidden" name="sessionId" value={item.id} />
							<Button type="submit" variant="secondary">{m.sessions_close({ device })}</Button>
						</form>
					{/if}
				</Card>
			</li>
		{/each}
	</ul>
	{#if data.sessions.some((item) => !item.current)}
		<form method="POST" action="?/cerrarTodas">
			<p>{m.sessions_close_all_hint()}</p>
			<Button type="submit" variant="secondary">{m.sessions_close_all()}</Button>
		</form>
	{/if}
{/if}

<style>
	.sessions {
		display: grid;
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	h2 {
		margin: 0;
		font-size: var(--font-size-lg);
		overflow-wrap: anywhere;
	}

	.data {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		gap: var(--space-4);
	}
</style>
