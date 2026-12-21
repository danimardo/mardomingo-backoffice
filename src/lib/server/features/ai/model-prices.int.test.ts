// Modelos conocidos (spec 005, D-05): los de la caché de precios. La importación de apps los usa como lista aprobada.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creditsFixture, type CreditsFixture } from '../../../../../tests/builders/credits';
import { toEpochMs } from '$lib/shared/time';
import { knownModelIdsOf } from './model-prices';
import { modelCache } from './schema';

let f: CreditsFixture;

beforeEach(() => {
	f = creditsFixture(Date.UTC(2026, 10, 21, 9, 0, 0));
});

afterEach(() => {
	f.close();
});

function cacheModel(modelId: string) {
	f.db
		.insert(modelCache)
		.values({
			modelId,
			pricing: { inputPerMTokMicroUsd: 1, outputPerMTokMicroUsd: 2 },
			modalities: ['text'],
			supportedParameters: [],
			fetchedAt: toEpochMs(1_792_879_200_000)
		})
		.run();
}

describe('knownModelIdsOf', () => {
	it('devuelve un conjunto vacío si la caché no tiene modelos', () => {
		expect(knownModelIdsOf({ db: f.db }).size).toBe(0);
	});

	it('devuelve los identificadores de los modelos de la caché', () => {
		cacheModel('modelo/uno');
		cacheModel('modelo/dos');
		expect(knownModelIdsOf({ db: f.db })).toEqual(new Set(['modelo/uno', 'modelo/dos']));
	});
});
