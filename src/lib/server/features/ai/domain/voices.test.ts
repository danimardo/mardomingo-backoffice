// Catálogo de voces (spec 002, T041): identificadores únicos e inmutables, y el del proveedor nunca se publica.
import { describe, expect, it } from 'vitest';
import { publicVoicesOf, resolveVoice, VOICE_CATALOG, type VoiceEntry } from './voices';

describe('catálogo de voces', () => {
	it('los identificadores propios son únicos y siguen el formato vNN', () => {
		const ids = VOICE_CATALOG.map((voice) => voice.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids.every((id) => /^v\d{2}$/.test(id))).toBe(true);
	});

	it('los identificadores publicados no cambian (inmutables)', () => {
		const byId = Object.fromEntries(
			VOICE_CATALOG.map((v) => [v.id, `${v.provider}:${v.providerVoice}`])
		);
		expect(byId['v01']).toBe('gemini:Zephyr');
		expect(byId['v04']).toBe('gemini:Kore');
		expect(byId['v30']).toBe('gemini:Sulafat');
		expect(byId['v31']).toBe('openai:alloy');
		expect(byId['v39']).toBe('openai:shimmer');
		expect(VOICE_CATALOG).toHaveLength(39);
	});

	it('lo publicado no lleva el identificador del proveedor ni su nombre interno', () => {
		const published = JSON.stringify(publicVoicesOf('gemini'));
		expect(published).not.toContain('providerVoice');
		expect(published).not.toContain('provider');
		expect(Object.keys(publicVoicesOf('openai')[0] ?? {}).sort()).toEqual([
			'description',
			'id',
			'name'
		]);
	});

	it('cada proveedor publica solo sus voces', () => {
		expect(publicVoicesOf('gemini')).toHaveLength(30);
		expect(publicVoicesOf('openai')).toHaveLength(9);
	});

	it('una voz retirada no se publica y no se resuelve', () => {
		const catalog: VoiceEntry[] = VOICE_CATALOG.map((v) =>
			v.id === 'v01' ? { ...v, retired: true } : v
		);
		expect(publicVoicesOf('gemini', catalog).some((v) => v.id === 'v01')).toBe(false);
		expect(resolveVoice('gemini', 'v01', catalog)).toEqual({ ok: false });
	});

	it('resuelve el identificador del proveedor, y falla con una voz inexistente o de otro proveedor', () => {
		expect(resolveVoice('gemini', 'v04')).toEqual({ ok: true, providerVoice: 'Kore' });
		expect(resolveVoice('openai', 'v04')).toEqual({ ok: false });
		expect(resolveVoice('gemini', 'v99')).toEqual({ ok: false });
	});
});
