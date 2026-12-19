// Chat con imagen de la operación de visión de LexVox (spec 002, LV-FR-02, LV-FR-08; T016): una imagen JPEG de hasta 2 MB
// se acepta y se cobra como cualquier petición de chat con entrada de imagen, y una mayor se rechaza con 413 y el límite
// efectivo, sin reservar saldo ni llamar al proveedor. La operación `improve` de la semilla hace de operación de visión.
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appOperations } from '$lib/server/features/apps/schema';
import { updateSetting } from '$lib/server/features/apps';
import { AppError } from '$lib/server/shared/errors';
import { insertAdmin } from '../../../../../tests/builders/apps';
import { chatFixture, type ChatFixture } from '../../../../../tests/builders/chat';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { runChat } from './service';
import { aiOperations } from './schema';

let f: ChatFixture;

beforeEach(() => {
	f = chatFixture();
	f.base.db
		.update(appOperations)
		.set({ capabilities: { image_input: true, structured_output: false, tools: false } })
		.where(and(eq(appOperations.appId, SEEDED_APP_ID), eq(appOperations.key, 'improve')))
		.run();
	updateSetting(f.deps.apps, {
		actorId: insertAdmin(f.base.db),
		key: 'max_image_mb',
		value: 2,
		reason: 'Límite de imagen de LexVox'
	});
});

afterEach(() => {
	f.close();
});

/** Imagen JPEG en _data URL_ de aproximadamente `megabytes` MB: el contenido no importa, solo el tamaño. */
function jpegDataUrl(megabytes: number): string {
	const base64Chars = Math.ceil(((megabytes * 1024 * 1024) / 3) * 4);
	return `data:image/jpeg;base64,${'A'.repeat(base64Chars)}`;
}

function visionBody(url: string) {
	return {
		operation: 'improve',
		messages: [
			{
				role: 'user' as const,
				content: [
					{ type: 'text' as const, text: 'Describe la imagen.' },
					{ type: 'image_url' as const, image_url: { url } }
				]
			}
		]
	};
}

describe('chat con imagen (LV-FR-02)', () => {
	it('una imagen JPEG de 1,5 MB se acepta, se envía al proveedor y se cobra', async () => {
		const response = await runChat(f.deps, f.context(), visionBody(jpegDataUrl(1.5)));

		expect(response).not.toBeNull();
		expect(response?.chargedMicro).toBeGreaterThan(0);
		expect(f.gateway.chatCalls).toHaveLength(1);
		expect(f.base.db.select().from(aiOperations).all()[0]).toMatchObject({ status: 'ok' });
	});

	it('una imagen mayor que el límite responde 413 con maxMb, sin reservar ni llamar al proveedor', async () => {
		const outcome = await runChat(f.deps, f.context(), visionBody(jpegDataUrl(2.5))).catch(
			(error: unknown) => error
		);

		expect(outcome).toBeInstanceOf(AppError);
		expect(outcome).toMatchObject({ code: 'PAYLOAD_TOO_LARGE', details: { maxMb: 2 } });
		expect(f.gateway.chatCalls).toHaveLength(0);
		expect(f.base.db.select().from(aiOperations).all()).toHaveLength(0);
	});
});
