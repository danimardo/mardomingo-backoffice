// Foto de perfil contra SQLite y `sharp` reales (spec 011, BE-FR-130 y 131).
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	EMAIL,
	accountsFixture,
	registration,
	verificationTokenFor,
	type AccountsFixture
} from '../../../../../tests/builders/accounts';
import { eventsNamed } from '../../../../../tests/builders/fake-logger';
import { adminAudit } from '$lib/server/features/audit/schema';
import { createAccounts, removePhotoByAdmin, type AdminUsersDeps, type Accounts } from './index';
import { PHOTO_UPLOADS_PER_HOUR } from './photo-rate.cache';
import { profilePhotos, user } from './schema';

let fixture: AccountsFixture;
let accounts: Accounts;
let userId: string;
let image: Buffer;

beforeEach(async () => {
	fixture = accountsFixture();
	accounts = createAccounts(fixture.config);
	await accounts.register(registration());
	await accounts.verifyEmail(verificationTokenFor(fixture.mail, EMAIL));
	const row = fixture.database.db.select().from(user).where(eq(user.email, EMAIL)).get();
	if (row === undefined) throw new Error('falta la cuenta');
	userId = row.id;
	image = await sharp({
		create: { width: 300, height: 200, channels: 3, background: { r: 10, g: 120, b: 90 } }
	})
		.jpeg()
		.toBuffer();
});

afterEach(() => {
	fixture.close();
});

const save = (bytes: Buffer = image) => accounts.photos.save(userId, { bytes, crop: null });
const rows = () => fixture.database.db.select().from(profilePhotos).all();
const audit = () => fixture.database.db.select().from(adminAudit).all();
const adminDeps = (): AdminUsersDeps => ({
	db: fixture.database.db,
	logger: fixture.config.logger,
	clock: fixture.config.clock,
	ids: fixture.config.ids,
	audit: { clock: fixture.config.clock, ids: fixture.config.ids, logger: fixture.logger }
});

describe('subir y quitar [BE-FR-130]', () => {
	it('guarda una sola imagen por cuenta, con su tamaño y su fecha', async () => {
		expect(await save()).toEqual({ status: 'saved' });
		expect(await save()).toEqual({ status: 'saved' });

		const [row] = rows();
		expect(rows()).toHaveLength(1);
		expect(row?.byteSize).toBe(row?.image.length);
		expect(accounts.photos.versionOf(userId)).toBe(row?.updatedAt);
		expect(accounts.photos.of(userId)?.image.equals(row?.image ?? Buffer.alloc(0))).toBe(true);
	});

	it('un rechazo conserva la foto anterior y registra solo el motivo', async () => {
		await save();
		const before = accounts.photos.of(userId);

		expect(await save(Buffer.from('no soy una imagen'))).toEqual({
			status: 'rejected',
			reason: 'type'
		});

		expect(accounts.photos.of(userId)).toEqual(before);
		expect(eventsNamed(fixture.logger, 'accounts.photo.rejected')).toHaveLength(1);
	});

	it('admite diez intentos por hora', async () => {
		for (let attempt = 0; attempt < PHOTO_UPLOADS_PER_HOUR; attempt += 1) {
			await save(Buffer.from('nada'));
		}

		expect(await save()).toEqual({ status: 'rejected', reason: 'rate' });
		expect(rows()).toHaveLength(0);
	});

	it('quitarla deja las iniciales; repetirlo no cambia nada', async () => {
		await save();

		accounts.photos.remove(userId);
		accounts.photos.remove(userId);

		expect(accounts.photos.of(userId)).toBeNull();
		expect(eventsNamed(fixture.logger, 'accounts.photo.removed')).toHaveLength(1);
	});

	it('[BE-FR-131/CA1] la exportación la incluye y el borrado de la cuenta la elimina en la misma transacción', async () => {
		await save();
		expect(accounts.photos.exportOf(userId)).toMatchObject({ contentType: 'image/webp' });

		accounts.anonymizeUser(userId);

		expect(rows()).toHaveLength(0);
		expect(accounts.photos.exportOf(userId)).toBeNull();
	});

	it('una cuenta borrada mientras se procesa la imagen no recibe foto', async () => {
		accounts.anonymizeUser(userId);

		expect(await save()).toEqual({ status: 'not_found' });
		expect(rows()).toHaveLength(0);
	});
});

describe('retirada por el administrador [BE-FR-130/CA4]', () => {
	const remove = (reason = 'imagen inapropiada') =>
		removePhotoByAdmin(adminDeps(), { adminId: userId, userId, reason });

	it('borra la foto, avisa a la persona y deja auditoría sin la imagen', async () => {
		await save();

		const entryId = remove();

		expect(entryId).not.toBeNull();
		expect(rows()).toHaveLength(0);
		expect(accounts.photos.removedByAdmin(userId)).toBe(true);
		expect(accounts.exportProfile(userId)?.photoRemovedByAdminAt).not.toBeNull();
		const [entry] = audit();
		expect(entry?.action).toBe('accounts.photo.remove');
		expect(entry?.reason).toBe('imagen inapropiada');
		expect(JSON.stringify(entry).length).toBeLessThan(600);
	});

	it('subir otra quita el aviso', async () => {
		await save();
		remove();

		await save();

		expect(accounts.photos.removedByAdmin(userId)).toBe(false);
	});

	it('sin foto no cambia ni audita', () => {
		expect(remove()).toBeNull();
		expect(audit()).toHaveLength(0);
		expect(accounts.photos.removedByAdmin(userId)).toBe(false);
	});

	it('sin motivo no hace nada', async () => {
		await save();

		expect(() => remove('  ')).toThrow();
		expect(rows()).toHaveLength(1);
	});

	it('una cuenta que no existe es un error', () => {
		expect(() =>
			removePhotoByAdmin(adminDeps(), { adminId: userId, userId: 'nadie', reason: 'x' })
		).toThrow();
	});
});
