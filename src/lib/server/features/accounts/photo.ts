// Foto de perfil (spec 011, BE-FR-130 y 131; ADR 0017). La imagen se regenera en el adaptador: aquí nunca se guarda lo que
// llegó. La retirada por el administrador va en la misma transacción que su entrada de auditoría, sin la imagen en ella.
import { and, eq, isNull } from 'drizzle-orm';
import type { Clock } from '$lib/server/adapters/clock/clock';
import type { ImageProcessor, ImageRejection } from '$lib/server/adapters/image/image-processor';
import type { Db } from '$lib/server/db/client';
import { immediateTransaction, type Tx } from '$lib/server/db/tx';
import { recordEntry } from '$lib/server/features/audit';
import type { Logger } from '$lib/server/logging/logger';
import { AppError } from '$lib/server/shared/errors';
import { requireReason } from '$lib/server/shared/reason';
import type { AdminUsersDeps } from './admin-users';
import { squareOf, type CropPpm } from './domain/crop';
import type { PhotoRate } from './photo-rate.cache';
import { profilePhotos, user } from './schema';

export interface PhotoDeps {
	readonly db: Db;
	readonly clock: Clock;
	readonly logger: Logger;
	readonly images: ImageProcessor;
	readonly rate: PhotoRate;
}

export type PhotoRejection = 'type' | 'size' | 'dimensions' | 'damaged' | 'rate';

export type SavePhotoOutcome =
	| { readonly status: 'saved' }
	| { readonly status: 'rejected'; readonly reason: PhotoRejection }
	| { readonly status: 'not_found' };

export interface PhotoInput {
	readonly bytes: Buffer;
	/** Recorte elegido en el navegador; `null`, el cuadrado central. */
	readonly crop: CropPpm | null;
}

const REASONS: Readonly<Record<ImageRejection, PhotoRejection>> = Object.freeze({
	type: 'type',
	dimensions: 'dimensions',
	damaged: 'damaged',
	region: 'dimensions'
});

export function rejectPhoto(
	logger: Logger,
	userId: string,
	reason: PhotoRejection
): SavePhotoOutcome {
	logger.child({ userId }).emit('accounts.photo.rejected', { reason });
	return { status: 'rejected', reason };
}

/** Guarda la foto de la cuenta, sustituyendo la anterior. Un rechazo conserva la que hubiera. */
export async function savePhoto(
	deps: PhotoDeps,
	userId: string,
	input: PhotoInput
): Promise<SavePhotoOutcome> {
	if (!deps.rate.take(userId, deps.clock.now())) return rejectPhoto(deps.logger, userId, 'rate');
	const result = await deps.images.toAvatar(input.bytes, (width, height) =>
		squareOf(width, height, input.crop)
	);
	if (!result.ok) return rejectPhoto(deps.logger, userId, REASONS[result.reason]);
	const saved = immediateTransaction(deps.db, (tx) => {
		// La cuenta pudo borrarse mientras se procesaba la imagen: una cuenta anonimizada no recibe foto.
		const alive = tx
			.update(user)
			.set({ photoRemovedByAdminAt: null })
			.where(and(eq(user.id, userId), isNull(user.deletedAt)))
			.run().changes;
		if (alive === 0) return false;
		const values = {
			image: result.image,
			byteSize: result.image.length,
			updatedAt: deps.clock.now()
		};
		tx.insert(profilePhotos)
			.values({ userId, ...values })
			.onConflictDoUpdate({ target: profilePhotos.userId, set: values })
			.run();
		return true;
	});
	if (!saved) return { status: 'not_found' };
	deps.logger.child({ userId }).emit('accounts.photo.saved', {});
	return { status: 'saved' };
}

export interface StoredPhoto {
	readonly image: Buffer;
	readonly updatedAt: number;
}

export function photoOf(db: Db, userId: string): StoredPhoto | null {
	const row = db
		.select({ image: profilePhotos.image, updatedAt: profilePhotos.updatedAt })
		.from(profilePhotos)
		.where(eq(profilePhotos.userId, userId))
		.get();
	return row ?? null;
}

/** Fecha de la foto, sin leer la imagen: decide si se pinta y versiona su dirección. */
export function photoVersionOf(db: Db, userId: string): number | null {
	const row = db
		.select({ updatedAt: profilePhotos.updatedAt })
		.from(profilePhotos)
		.where(eq(profilePhotos.userId, userId))
		.get();
	return row?.updatedAt ?? null;
}

/** Si el administrador retiró la foto y la persona aún no ha subido otra. */
export function photoRemovedByAdmin(db: Db, userId: string): boolean {
	const row = db
		.select({ at: user.photoRemovedByAdminAt })
		.from(user)
		.where(eq(user.id, userId))
		.get();
	return row !== undefined && row.at !== null;
}

function deletePhoto(tx: Db | Tx, userId: string): boolean {
	return tx.delete(profilePhotos).where(eq(profilePhotos.userId, userId)).run().changes > 0;
}

/** La persona quita su foto. Sin foto no cambia nada. */
export function removePhoto(
	deps: { readonly db: Db; readonly logger: Logger },
	userId: string
): void {
	if (deletePhoto(deps.db, userId)) {
		deps.logger.child({ userId }).emit('accounts.photo.removed', {});
	}
}

/**
 * El administrador quita la foto de una cuenta, con motivo (BE-FR-131). Borrado, marca y auditoría en la misma transacción.
 * Devuelve el id de la entrada, o `null` si no había foto (y entonces no audita).
 */
export function removePhotoByAdmin(
	deps: AdminUsersDeps,
	input: { readonly adminId: string; readonly userId: string; readonly reason: string }
): string | null {
	const reason = requireReason(input.reason);
	return immediateTransaction(deps.db, (tx) => {
		const exists = tx.select({ id: user.id }).from(user).where(eq(user.id, input.userId)).get();
		if (exists === undefined) throw new AppError('NOT_FOUND');
		const current = tx
			.select({ updatedAt: profilePhotos.updatedAt })
			.from(profilePhotos)
			.where(eq(profilePhotos.userId, input.userId))
			.get();
		if (current === undefined) return null;
		deletePhoto(tx, input.userId);
		tx.update(user)
			.set({ photoRemovedByAdminAt: deps.clock.now() })
			.where(eq(user.id, input.userId))
			.run();
		const entryId = recordEntry(
			tx,
			{
				adminId: input.adminId,
				action: 'accounts.photo.remove',
				entity: 'user',
				entityId: input.userId,
				before: { photo: true, updatedAt: new Date(current.updatedAt).toISOString() },
				after: { photo: false },
				reason
			},
			deps.audit
		);
		deps.logger.child({ userId: input.userId }).emit('accounts.photo.removed_by_admin', {});
		return entryId;
	});
}

export interface PhotoExport {
	readonly contentType: 'image/webp';
	readonly updatedAt: string;
	readonly dataBase64: string;
}

/** La foto para la exportación RGPD. */
export function exportPhoto(db: Db, userId: string): PhotoExport | null {
	const photo = photoOf(db, userId);
	return photo === null
		? null
		: {
				contentType: 'image/webp',
				updatedAt: new Date(photo.updatedAt).toISOString(),
				dataBase64: photo.image.toString('base64')
			};
}
