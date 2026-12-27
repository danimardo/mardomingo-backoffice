<script lang="ts">
	import { reasonHelp } from '$lib/help/admin-common';
	import * as userHelp from '$lib/help/admin-users';
	// `/admin/usuarios/invitaciones/[id]` (spec 009): detalle y acciones de una invitación. Sin JavaScript funciona igual.
	import { ADMIN_FORMAT_TAG } from '$lib/shared/locale';
	import { resolve } from '$app/paths';
	import PageHeader from '$lib/components/layout/PageHeader.svelte';
	import Banner from '$lib/components/ui/Banner.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import DetailList from '$lib/components/ui/DetailList.svelte';
	import FormGrid from '$lib/components/ui/FormGrid.svelte';
	import TextField from '$lib/components/ui/TextField.svelte';
	import {
		invitationFieldError,
		invitationStateLabel,
		invitationStateTone
	} from '$lib/components/admin/invitation-labels';
	import { formatCredits } from '$lib/format/credits';
	import { formatDateTime } from '$lib/format/dates';
	import { REASON_MAX_LENGTH } from '$lib/schemas/common/reason';
	import * as m from '$lib/paraglide/messages.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const invitation = $derived(data.invitation);
	const open = $derived(invitation.state !== 'accepted' && invitation.state !== 'revoked');
	const erasable = $derived(invitation.state !== 'accepted' && invitation.email !== null);
	const when = (ms: number): string => formatDateTime(new Date(ms).toISOString(), ADMIN_FORMAT_TAG);

	const failure = $derived.by(() => {
		if (!form || !('status' in form)) return '';
		switch (form.status) {
			case 'too_soon':
				return m.admin_invitations_too_soon({
					seconds: String('seconds' in form ? form.seconds : 60)
				});
			case 'account_exists':
				return m.admin_invitations_account_exists();
			case 'pending_exists':
				return m.admin_invitations_pending_exists();
			case 'accepted':
				return m.admin_invitations_already_accepted();
			case 'revoked':
				return m.admin_invitations_already_revoked();
			case 'unavailable':
				return m.admin_invitations_unavailable();
			default:
				return m.admin_invitations_error();
		}
	});

	function reasonError(scope: string): string {
		if (!form || !('errors' in form) || form.scope !== scope) return '';
		return invitationFieldError(form.errors.motivo);
	}
</script>

<svelte:head>
	<title>{m.admin_invitations_detail_title()}</title>
</svelte:head>

<PageHeader
	title={m.admin_invitations_detail_title()}
	description={invitation.email ?? m.admin_invitations_email_erased()}
>
	{#snippet actions()}
		<Chip tone={invitationStateTone(invitation.state)}
			>{invitationStateLabel(invitation.state)}</Chip
		>
		<Button href={resolve('/admin/usuarios/invitaciones')} variant="ghost"
			>{m.admin_invitations_title()}</Button
		>
	{/snippet}
</PageHeader>

{#if data.saved !== null}
	<p role="status">
		{m.admin_notice_saved()}
		<a href="{resolve('/admin/auditoria')}/{encodeURIComponent(data.saved)}"
			>{m.admin_notice_audit_link()}</a
		>
	</p>
{/if}
{#if data.notice === 'sent'}
	<p role="status">{m.admin_invitations_sent()}</p>
{:else if data.notice === 'send_failed'}
	<Banner level="critical">{m.admin_invitations_send_failed()}</Banner>
{/if}
{#if failure !== ''}
	<Banner level="critical">{failure}</Banner>
{/if}

<Card>
	<DetailList
		items={[
			{
				label: m.admin_invitations_credits(),
				value: formatCredits(invitation.amountMicro, ADMIN_FORMAT_TAG)
			},
			{
				label: m.admin_invitations_expiry(),
				value:
					invitation.expiryDays === null
						? m.admin_invitations_no_expiry()
						: m.admin_invitations_expiry_days({ days: String(invitation.expiryDays) })
			},
			{
				label: m.admin_invitations_no_daily_cap(),
				value: invitation.noDailyCap ? m.admin_invitations_yes() : m.admin_invitations_no()
			},
			{ label: m.admin_invitations_message(), value: invitation.message ?? '—' },
			{ label: m.admin_invitations_reason(), value: invitation.reason ?? '—' },
			{ label: m.admin_invitations_created(), value: when(invitation.createdAt) },
			{ label: m.admin_invitations_last_sent(), value: when(invitation.lastSentAt) },
			{ label: m.admin_invitations_link_expires(), value: when(invitation.linkExpiresAt) },
			...(invitation.revokeReason !== null
				? [{ label: m.admin_invitations_revoke_reason(), value: invitation.revokeReason }]
				: [])
		]}
	/>
	{#if invitation.userId !== null}
		<p>
			<a href={resolve(`/admin/usuarios/${invitation.userId}`)}
				>{m.admin_invitations_open_account()}</a
			>
		</p>
	{/if}
</Card>

{#if invitation.canResend}
	<Card title={m.admin_invitations_resend()}>
		<p>{m.admin_invitations_resend_hint()}</p>
		<form method="POST" action="?/reenviar">
			<Button type="submit" variant="primary">{m.admin_invitations_resend()}</Button>
		</form>
	</Card>
{/if}

{#if open}
	<Card title={m.admin_invitations_revoke()}>
		<p>{m.admin_invitations_revoke_hint()}</p>
		<form method="POST" action="?/anular">
			<FormGrid>
				<TextField
					id="motivo-anular"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_invitations_action_reason()}
					error={reasonError('anular')}
					maxlength={REASON_MAX_LENGTH}
					required
				/>
				<div data-actions>
					<Button type="submit" variant="secondary">{m.admin_invitations_revoke()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>
{/if}

{#if erasable}
	<Card title={m.admin_invitations_erase()}>
		<p>{m.admin_invitations_erase_hint()}</p>
		<form method="POST" action="?/borrarDatos">
			<FormGrid>
				<TextField
					id="motivo-borrar"
					help={reasonHelp()}
					name="motivo"
					label={m.admin_invitations_action_reason()}
					error={reasonError('borrarDatos')}
					maxlength={REASON_MAX_LENGTH}
					required
				/>
				<Checkbox
					id="confirmado"
					helpSubject={m.admin_invitations_erase_confirm()}
					help={userHelp.eraseConfirmHelp()}
					name="confirmado"
					value="true">{m.admin_invitations_erase_confirm()}</Checkbox
				>
				<div data-actions>
					<Button type="submit" variant="secondary">{m.admin_invitations_erase()}</Button>
				</div>
			</FormGrid>
		</form>
	</Card>
{/if}
