// Invitaciones con saldo de regalo (spec 009; ADR 0015; contracts/web-routes.md). Crear, reenviar, anular, borrar datos,
// aceptar y purgar. Las transacciones se abren aquí; las de `credits`, `legal` y `audit` quedan anidadas como puntos de
// guardado. El resumen de la contraseña y el envío del correo van fuera. Ningún registro ni entrada de auditoría lleva
// correo, mensaje ni enlace.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import { recordEntry, type AuditDeps } from '$lib/server/features/audit';
import type { Credits } from '$lib/server/features/credits';
import { currentVersions, recordAcceptances } from '$lib/server/features/legal';
import { sendAccountEmail } from '$lib/server/features/notifications';
import { AppError } from '$lib/server/shared/errors';
import { MICRO_PER_CREDIT, toMicro } from '$lib/shared/money';
import { toEpochMs, type EpochMs } from '$lib/shared/time';
import {
	blocksInvitation,
	creditsFitInvitation,
	expiryDaysFit,
	INVITATION_LINK_TTL_MS,
	invitationReasonIssueOf,
	invitationStateOf,
	isLinkUsable,
	messageIssueOf,
	purgeDueOf,
	resendWaitMs,
	type InvitationState
} from './domain/invitation';
import { normalizeEmail } from './domain/email';
import { hashNormalizedEmail } from './email-hash';
import { rememberLocale } from './locale';
import { localizedPathOf, resolveLocale, type Locale } from '$lib/shared/locale';
import * as repo from './invitations-repository';
import { isDisposableDomain } from './repository';
import { headersFor, ipRateLimited, numberSetting, type AccountsDeps } from './service';

export interface InvitationDeps extends AccountsDeps {
	readonly credits: Credits;
	readonly publicWebUrl: string;
}

export const INVITATIONS_PAGE_SIZE = 25;

const HOUR_MS = 60 * 60 * 1000;
/** Contador propio en el ámbito `signup`, aparte del de registros y del hueco de altas (R-07). */
const RATE_KEY_PREFIX = 'invite:';

const hashToken = (token: string): string =>
	createHash('sha256').update(token, 'utf8').digest('hex');
const newToken = (): string => randomBytes(32).toString('base64url');
const auditDepsOf = (deps: InvitationDeps): AuditDeps => ({
	clock: deps.clock,
	ids: deps.ids,
	logger: deps.logger
});

const invalid = (field: string): never => {
	throw new AppError('VALIDATION_ERROR', { field });
};

function checkedReason(reason: string): string {
	if (invitationReasonIssueOf(reason) !== null) return invalid('reason');
	return reason.trim();
}

function termsOf(row: repo.InvitationRow) {
	return {
		amountMicro: Number(row.amountMicro),
		expiryDays: row.expiryDays,
		noDailyCap: row.noDailyCap
	};
}

function audit(
	tx: Tx,
	deps: InvitationDeps,
	input: {
		readonly adminId: string;
		readonly action: string;
		readonly invitationId: string;
		readonly before: Record<string, unknown> | null;
		readonly after: Record<string, unknown>;
		readonly reason: string | null;
	}
): string {
	return recordEntry(
		tx,
		{
			adminId: input.adminId,
			action: input.action,
			entity: 'invitation',
			entityId: input.invitationId,
			before: input.before,
			after: input.after,
			reason: input.reason
		},
		auditDepsOf(deps)
	);
}

/** Envía el correo de una invitación ya guardada y anota el resultado (IN-FR-012; R-09). */
async function deliver(
	deps: InvitationDeps,
	input: { readonly id: string; readonly token: string; readonly sendCount: number }
): Promise<boolean> {
	const row = repo.invitationById(deps.db, input.id);
	if (row?.email == null) return false;
	const locale = resolveLocale({
		enabled: deps.enabledLocales(),
		surface: 'email',
		account: row.locale
	});
	const sent = await sendAccountEmail(deps.notifications, {
		reason: 'invitation',
		to: row.email,
		locale: row.locale,
		link: `${deps.publicWebUrl}/invitacion?token=${encodeURIComponent(input.token)}`,
		invitation: {
			credits: Number(row.amountMicro) / MICRO_PER_CREDIT,
			expiryDays: row.expiryDays,
			message: row.message,
			privacyUrl: `${deps.publicWebUrl}${localizedPathOf('/privacidad', locale)}`
		},
		idempotencyKey: `invitation-${input.id}-${String(input.sendCount)}`
	});
	immediateTransaction(deps.db, (tx) => {
		repo.setSendStatus(tx, input.id, input.sendCount, sent);
	});
	deps.logger.emit('accounts.invitation.send', { status: sent ? 'sent' : 'failed' });
	return sent;
}

// ---------------------------------------------------------------------------------------------------------------------
// Crear (IN-FR-001 a 008)

export type InvitationCheck =
	| { readonly status: 'account_exists'; readonly userId: string }
	| { readonly status: 'pending_exists'; readonly id: string }
	| {
			readonly status: 'free';
			readonly disposable: boolean;
			readonly sharedNormalized: boolean;
	  };

/** Lo que el administrador ve antes de enviar: si la dirección se puede invitar y los avisos. No escribe. */
export function checkInvitation(deps: InvitationDeps, address: string): InvitationCheck {
	const email = address.trim().toLowerCase();
	const existing = repo.accountByEmail(deps.db, email);
	if (existing !== undefined && blocksInvitation(existing)) {
		return { status: 'account_exists', userId: existing.id };
	}
	const pending = repo.pendingInvitationOf(deps.db, email);
	if (pending !== undefined && pending.linkExpiresAt > deps.clock.now()) {
		return { status: 'pending_exists', id: pending.id };
	}
	return {
		status: 'free',
		disposable: isDisposableDomain(deps.db, email.slice(email.lastIndexOf('@') + 1)),
		sharedNormalized: repo.sharesNormalizedForm(deps.db, email, normalizeEmail(email))
	};
}

export interface CreateInvitationInput {
	readonly adminId: string;
	readonly email: string;
	/** Créditos enteros de regalo, de 0 a 100.000. */
	readonly credits: number;
	/** Días de caducidad del saldo desde la aceptación; `null`, sin caducidad. */
	readonly expiryDays: number | null;
	readonly message: string | null;
	readonly noDailyCap: boolean;
	readonly reason: string;
	/** Idioma del correo y de la cuenta que se cree; español si no se indica. */
	readonly locale?: string;
	/** Clave del formulario de confirmación: repetirlo no crea ni envía otra (R-09). */
	readonly formKey: string;
}

export type CreateInvitationOutcome =
	| { readonly status: 'created'; readonly id: string; readonly sent: boolean }
	| { readonly status: 'repeated'; readonly id: string }
	| { readonly status: 'account_exists'; readonly userId: string }
	| { readonly status: 'pending_exists'; readonly id: string };

export async function createInvitation(
	deps: InvitationDeps,
	input: CreateInvitationInput
): Promise<CreateInvitationOutcome> {
	const reason = checkedReason(input.reason);
	if (!creditsFitInvitation(input.credits)) return invalid('credits');
	if (!expiryDaysFit(input.expiryDays)) return invalid('expiryDays');
	const message = input.message === null ? '' : input.message.trim();
	if (messageIssueOf(message) !== null) return invalid('message');
	const email = input.email.trim().toLowerCase();
	const locale = input.locale ?? 'es';
	if (!deps.enabledLocales().some((active) => active === locale)) return invalid('locale');
	const token = newToken();

	const outcome = immediateTransaction(deps.db, (tx): CreateInvitationOutcome => {
		const repeated = repo.invitationByFormKey(tx, input.formKey);
		if (repeated !== undefined) return { status: 'repeated', id: repeated.id };
		const existing = repo.accountByEmail(tx, email);
		if (existing !== undefined && blocksInvitation(existing)) {
			return { status: 'account_exists', userId: existing.id };
		}
		const now = deps.clock.now();
		repo.expireOverdue(tx, now, email);
		const pending = repo.pendingInvitationOf(tx, email);
		if (pending !== undefined) return { status: 'pending_exists', id: pending.id };

		const id = deps.ids('ivt');
		const amountMicro = input.credits * MICRO_PER_CREDIT;
		repo.insertInvitation(tx, {
			id,
			email,
			message: message === '' ? null : message,
			locale,
			tokenHash: hashToken(token),
			amountMicro: toMicro(amountMicro),
			expiryDays: input.expiryDays,
			noDailyCap: input.noDailyCap,
			reason,
			adminId: input.adminId,
			status: 'pending',
			sendStatus: 'sending',
			sendCount: 1,
			formKey: input.formKey,
			createdAt: now,
			lastSentAt: now,
			linkExpiresAt: toEpochMs(now + INVITATION_LINK_TTL_MS)
		});
		audit(tx, deps, {
			adminId: input.adminId,
			action: 'accounts.invitation.create',
			invitationId: id,
			before: null,
			after: { amountMicro, expiryDays: input.expiryDays, noDailyCap: input.noDailyCap },
			reason
		});
		return { status: 'created', id, sent: false };
	});

	if (outcome.status !== 'created') return outcome;
	deps.logger.emit('accounts.invitation.created', {});
	return { ...outcome, sent: await deliver(deps, { id: outcome.id, token, sendCount: 1 }) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Seguir, reenviar, anular y borrar datos (IN-FR-013, 024 a 026)

export type ResendOutcome =
	| { readonly status: 'resent'; readonly sent: boolean }
	| { readonly status: 'too_soon'; readonly waitMs: number }
	| { readonly status: 'account_exists'; readonly userId: string }
	| { readonly status: 'pending_exists'; readonly id: string }
	| { readonly status: 'accepted' | 'revoked' | 'unavailable' | 'not_found' };

export async function resendInvitation(
	deps: InvitationDeps,
	input: { readonly adminId: string; readonly id: string }
): Promise<ResendOutcome> {
	const token = newToken();
	const outcome = immediateTransaction(
		deps.db,
		(tx): Exclude<ResendOutcome, { status: 'resent' }> | { status: 'ready'; sendCount: number } => {
			const row = repo.invitationById(tx, input.id);
			if (row === undefined) return { status: 'not_found' };
			if (row.status === 'accepted' || row.status === 'revoked') return { status: row.status };
			if (row.email === null) return { status: 'unavailable' };
			const now = deps.clock.now();
			const waitMs = resendWaitMs(row.lastSentAt, now);
			if (waitMs > 0) return { status: 'too_soon', waitMs };
			// Revivir una caducada es como invitar: no si ya hay cuenta. Una pendiente sí se reenvía: el enlace es la única forma
			// de cobrar el regalo, también para quien se registró por su cuenta (IN-FR-030).
			const existing = repo.accountByEmail(tx, row.email);
			const lapsed = row.status === 'expired' || row.linkExpiresAt <= now;
			if (existing !== undefined && (existing.banned || (lapsed && blocksInvitation(existing)))) {
				return { status: 'account_exists', userId: existing.id };
			}
			repo.expireOverdue(tx, now, row.email);
			const pending = repo.pendingInvitationOf(tx, row.email);
			if (pending !== undefined && pending.id !== row.id) {
				return { status: 'pending_exists', id: pending.id };
			}
			const sendCount = row.sendCount + 1;
			repo.updateInvitation(tx, row.id, {
				status: 'pending',
				tokenHash: hashToken(token),
				sendStatus: 'sending',
				sendCount,
				lastSentAt: now,
				linkExpiresAt: toEpochMs(now + INVITATION_LINK_TTL_MS),
				resolvedAt: null
			});
			audit(tx, deps, {
				adminId: input.adminId,
				action: 'accounts.invitation.resend',
				invitationId: row.id,
				before: { sendCount: row.sendCount },
				after: { ...termsOf(row), sendCount },
				reason: null
			});
			return { status: 'ready', sendCount };
		}
	);

	if (outcome.status !== 'ready') return outcome;
	const sent = await deliver(deps, { id: input.id, token, sendCount: outcome.sendCount });
	return { status: 'resent', sent };
}

export type ResolveOutcome =
	| { readonly status: 'done'; readonly auditId: string }
	| { readonly status: 'accepted' | 'revoked' | 'not_found' };

interface ResolveInput {
	readonly adminId: string;
	readonly id: string;
	readonly reason: string;
}

/** Anula una invitación sin aceptar. Una ya caducada conserva el instante de caducidad: anularla no alarga la retención. */
function resolveInvitation(
	deps: InvitationDeps,
	input: ResolveInput,
	erase: boolean
): ResolveOutcome {
	const reason = checkedReason(input.reason);
	return immediateTransaction(deps.db, (tx): ResolveOutcome => {
		const row = repo.invitationById(tx, input.id);
		if (row === undefined) return { status: 'not_found' };
		if (row.status === 'accepted') return { status: 'accepted' };
		if (row.status === 'revoked' && !erase) return { status: 'revoked' };
		const resolvedAt =
			row.status === 'revoked' && row.resolvedAt !== null
				? row.resolvedAt
				: toEpochMs(Math.min(deps.clock.now(), row.linkExpiresAt));
		repo.updateInvitation(tx, row.id, {
			status: 'revoked',
			tokenHash: null,
			revokeReason: reason,
			resolvedAt,
			...(erase ? { email: null, message: null } : {})
		});
		const auditId = audit(tx, deps, {
			adminId: input.adminId,
			action: erase ? 'accounts.invitation.erase' : 'accounts.invitation.revoke',
			invitationId: row.id,
			before: { status: row.status },
			after: { status: 'revoked', ...termsOf(row) },
			reason
		});
		deps.logger.emit(erase ? 'accounts.invitation.erased' : 'accounts.invitation.revoked', {});
		return { status: 'done', auditId };
	});
}

export const revokeInvitation = (deps: InvitationDeps, input: ResolveInput): ResolveOutcome =>
	resolveInvitation(deps, input, false);

/** «Borrar datos» a petición de la persona invitada: anula y borra correo, mensaje y enlace en el momento (IN-FR-026). */
export const eraseInvitation = (deps: InvitationDeps, input: ResolveInput): ResolveOutcome =>
	resolveInvitation(deps, input, true);

export interface InvitationView {
	readonly id: string;
	/** `null` si ya se borró y no llegó a haber cuenta. */
	readonly email: string | null;
	readonly message: string | null;
	readonly amountMicro: number;
	readonly expiryDays: number | null;
	readonly noDailyCap: boolean;
	readonly reason: string | null;
	readonly revokeReason: string | null;
	readonly state: InvitationState;
	readonly createdAt: EpochMs;
	readonly lastSentAt: EpochMs;
	readonly linkExpiresAt: EpochMs;
	readonly resolvedAt: EpochMs | null;
	readonly userId: string | null;
	/** ¿Quedan datos que permitan reenviar? */
	readonly canResend: boolean;
}

function viewOf({ invitation: row, accountEmail }: repo.ListedRow, now: EpochMs): InvitationView {
	const state = invitationStateOf(row, now);
	return {
		id: row.id,
		email: row.email ?? accountEmail,
		message: row.message,
		...termsOf(row),
		reason: row.reason,
		revokeReason: row.revokeReason,
		state,
		createdAt: row.createdAt,
		lastSentAt: row.lastSentAt,
		linkExpiresAt: row.linkExpiresAt,
		resolvedAt: row.resolvedAt,
		userId: row.userId,
		canResend: row.email !== null && state !== 'revoked' && state !== 'accepted'
	};
}

export interface InvitationList {
	readonly rows: readonly InvitationView[];
	readonly page: number;
	readonly pages: number;
}

export function listInvitations(
	deps: InvitationDeps,
	input: {
		readonly page: number;
		readonly order: repo.InvitationOrder;
		readonly direction: repo.SortDirection;
	}
): InvitationList {
	const now = deps.clock.now();
	const pages = Math.max(1, Math.ceil(repo.invitationCount(deps.db) / INVITATIONS_PAGE_SIZE));
	const page = Math.min(Math.max(1, input.page), pages);
	const rows = repo.invitationPage(deps.db, {
		order: input.order,
		direction: input.direction,
		limit: INVITATIONS_PAGE_SIZE,
		offset: (page - 1) * INVITATIONS_PAGE_SIZE,
		now
	});
	return { rows: rows.map((row) => viewOf(row, now)), page, pages };
}

export function invitationDetail(deps: InvitationDeps, id: string): InvitationView | null {
	const row = repo.listedInvitation(deps.db, id);
	return row === undefined ? null : viewOf(row, deps.clock.now());
}

// ---------------------------------------------------------------------------------------------------------------------
// Aceptar (IN-FR-014 a 018, 022, 027, 030, 031)

function countAttempt(deps: InvitationDeps, remoteIp: string | null): void {
	if (remoteIp === null) return;
	ipRateLimited(
		deps,
		'signup',
		remoteIp,
		deps.clock.now(),
		HOUR_MS,
		numberSetting(deps, 'signup_attempts_per_ip_hour'),
		RATE_KEY_PREFIX
	);
}

/** La invitación que abre ese enlace, o `undefined` si no sirve. Una cuenta bloqueada lo deja sin valor (IN-FR-030). */
function usableByToken(
	db: Tx | InvitationDeps['db'],
	token: string,
	now: EpochMs
): (repo.InvitationRow & { readonly email: string }) | undefined {
	const row = repo.invitationByTokenHash(db, hashToken(token));
	if (row === undefined || row.email === null || !isLinkUsable(row, now)) return undefined;
	if (repo.accountByEmail(db, row.email)?.banned === true) return undefined;
	return { ...row, email: row.email };
}

export interface InvitationOffer {
	readonly email: string;
	readonly amountMicro: number;
	readonly expiryDays: number | null;
}

/** Lo que ve quien abre el enlace. Abrirlo no consume nada; un enlace no válido cuenta para el límite por IP (R-07). */
export function invitationOfToken(
	deps: InvitationDeps,
	token: string,
	remoteIp: string | null
): InvitationOffer | null {
	const row = usableByToken(deps.db, token, deps.clock.now());
	if (row === undefined) {
		countAttempt(deps, remoteIp);
		return null;
	}
	return { email: row.email, amountMicro: Number(row.amountMicro), expiryDays: row.expiryDays };
}

export interface AcceptInvitationInput {
	readonly token: string;
	readonly password: string;
	readonly versions: { readonly terms: string; readonly privacy: string; readonly aup: string };
	readonly ageDeclared: boolean;
	readonly remoteIp: string | null;
	/** Idioma de la pantalla de aceptación (ID-FR-023). */
	readonly shownIn?: Locale | undefined;
}

export type AcceptInvitationOutcome =
	/** `signedIn` es falso si la cuenta quedó creada pero no se pudo abrir la sesión: se pide iniciarla. */
	{ readonly status: 'accepted'; readonly signedIn: boolean } | { readonly status: 'invalid' };

export async function acceptInvitation(
	deps: InvitationDeps,
	input: AcceptInvitationInput
): Promise<AcceptInvitationOutcome> {
	countAttempt(deps, input.remoteIp);
	const rejected = (): AcceptInvitationOutcome => {
		deps.logger.emit('accounts.invitation.rejected', { reason: 'invalid_link' });
		return { status: 'invalid' };
	};
	if (usableByToken(deps.db, input.token, deps.clock.now()) === undefined) return rejected();

	const current = currentVersions(deps.legal, deps.clock.now(), ['terms', 'privacy', 'aup']);
	if (
		current.get('terms')?.version !== input.versions.terms ||
		current.get('privacy')?.version !== input.versions.privacy ||
		current.get('aup')?.version !== input.versions.aup
	) {
		deps.logger.emit('accounts.invitation.rejected', { reason: 'legal_version_changed' });
		throw new AppError('LEGAL_VERSION_CHANGED');
	}

	const passwordHash = await hashPassword(input.password);
	const minAge = numberSetting(deps, 'min_age');

	const applied = immediateTransaction(deps.db, (tx) => {
		const now = deps.clock.now();
		// Se vuelve a leer dentro de la transacción: otro envío puede haberlo gastado mientras se resumía la contraseña.
		const row = usableByToken(tx, input.token, now);
		if (row === undefined) return null;
		const existing = repo.accountByEmail(tx, row.email);
		const emailNormalized = normalizeEmail(row.email);
		let userId: string;
		let closed = 0;
		const keep = existing !== undefined && existing.emailVerified && !existing.deleted;
		if (keep) {
			userId = existing.id;
			closed = repo.resetAccess(tx, { userId, accountRowId: randomUUID(), passwordHash, now });
		} else {
			if (existing !== undefined) repo.deleteUnverifiedAccount(tx, existing.id);
			userId = randomUUID();
			repo.insertVerifiedAccount(tx, {
				userId,
				accountRowId: randomUUID(),
				email: row.email,
				emailNormalized,
				passwordHash,
				now
			});
		}
		rememberLocale(deps, userId, row.locale, 'invitation', tx);
		recordAcceptances(tx, deps.legal, {
			userId,
			appId: null,
			ip: input.remoteIp,
			now,
			shownIn: input.shownIn,
			accepted: [
				{ document: 'terms', version: input.versions.terms },
				{ document: 'privacy', version: input.versions.privacy },
				{ document: 'aup', version: input.versions.aup },
				...(input.ageDeclared
					? [{ document: 'age_declaration' as const, version: String(minAge) }]
					: [])
			]
		});
		// La bienvenida es del alta, no del regalo: una cuenta que ya existía no la repite (IN-FR-022, IN-FR-030).
		if (!keep) {
			deps.credits.grantWelcome({
				userId,
				emailNormalizedHash: hashNormalizedEmail(emailNormalized, deps.emailHashKey)
			});
		}
		if (row.amountMicro > 0) {
			deps.credits.grantGift({
				userId,
				invitationId: row.id,
				amountMicro: Number(row.amountMicro),
				expiryDays: row.expiryDays,
				adminId: row.adminId,
				reason: row.reason ?? 'invitación'
			});
		}
		if (row.noDailyCap) deps.credits.exemptFromDailyCap(userId);
		repo.updateInvitation(tx, row.id, {
			status: 'accepted',
			userId,
			resolvedAt: now,
			email: null,
			message: null,
			tokenHash: null
		});
		return { email: row.email, keep, closed };
	});

	if (applied === null) return rejected();
	if (applied.closed > 0) {
		deps.logger.emit('accounts.session.revoked', {
			reason: 'password_changed',
			count: applied.closed
		});
	}
	deps.logger.emit('accounts.invitation.accepted', {
		status: applied.keep ? 'existing' : 'new'
	});

	try {
		await deps.auth.api.signInEmail({
			body: { email: applied.email, password: input.password },
			headers: headersFor(input.remoteIp)
		});
		return { status: 'accepted', signedIn: true };
	} catch (error) {
		deps.logger.emit('accounts.invitation.signin_failed', { err: error });
		return { status: 'accepted', signedIn: false };
	}
}

// ---------------------------------------------------------------------------------------------------------------------
// Retención, exportación y borrado de la cuenta (IN-FR-026, 028). Solo las llama `privacy`.

/**
 * Borra correo, mensaje y enlace de las invitaciones anuladas o caducadas hace 30 días, y la fila entera de las aceptadas,
 * anuladas o caducadas antes de `resolvedBefore`. La auditoría del administrador no se toca. Devuelve cuántas ha tratado.
 */
export function purgeInvitations(deps: InvitationDeps, resolvedBefore: EpochMs): number {
	return immediateTransaction(deps.db, (tx) => {
		const now = deps.clock.now();
		repo.expireOverdue(tx, now);
		const due = repo.unpurgedInvitations(tx).filter((row) => purgeDueOf(row, now));
		for (const row of due) {
			repo.updateInvitation(tx, row.id, { email: null, message: null, tokenHash: null });
		}
		const count = due.length + repo.deleteResolvedBefore(tx, resolvedBefore);
		if (count > 0) deps.logger.emit('accounts.invitation.purged', { count });
		return count;
	});
}

export interface InvitationExport {
	readonly createdAt: string;
	readonly acceptedAt: string | null;
	readonly amountMicro: number;
	readonly expiryDays: number | null;
}

export function exportInvitations(deps: InvitationDeps, userId: string): InvitationExport[] {
	const iso = (ms: number): string => new Date(ms).toISOString();
	return repo.invitationsOfUser(deps.db, userId).map((row) => ({
		createdAt: iso(row.createdAt),
		acceptedAt: row.resolvedAt === null ? null : iso(row.resolvedAt),
		amountMicro: Number(row.amountMicro),
		expiryDays: row.expiryDays
	}));
}

export function eraseInvitationsOf(deps: InvitationDeps, userId: string): void {
	immediateTransaction(deps.db, (tx) => {
		repo.clearInvitationReasons(tx, userId);
	});
}
