// Ajustes por app del login por navegador contra SQLite real (spec 003, T009; OA-FR-02, OA-FR-03): desactivado por defecto,
// camino de retorno por defecto `/callback`, y solo la administración los cambia, validados y auditados.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '$lib/server/shared/errors';
import { copyOfTemplate, type TestDatabase } from '../../../../../tests/builders/database';
import { appsTestContext, type AppsTestContext } from '../../../../../tests/builders/apps';
import { SEEDED_APP_ID } from '../../../../../tests/setup/integration.global-setup';
import { browserLoginOf, updateAppOverrides } from './index';

let database: TestDatabase | undefined;
let ctx: AppsTestContext;

beforeEach(() => {
	database = copyOfTemplate();
	ctx = appsTestContext(database.db);
});

afterEach(() => {
	database?.dispose();
	database = undefined;
});

function change(overrides: unknown): void {
	updateAppOverrides(ctx.deps, {
		actorId: ctx.adminId,
		appId: SEEDED_APP_ID,
		overrides,
		reason: 'Prueba del login por navegador'
	});
}

describe('ajustes por app del login por navegador', () => {
	it('por defecto el flujo está desactivado y el camino es /callback', () => {
		expect(browserLoginOf(ctx.deps, 'secretario')).toMatchObject({
			id: SEEDED_APP_ID,
			status: 'active',
			enabled: false,
			redirectPath: '/callback'
		});
	});

	it('una app desconocida no tiene ajustes', () => {
		expect(browserLoginOf(ctx.deps, 'no-existe')).toBeUndefined();
	});

	it('la administración activa el flujo y fija otro camino', () => {
		change({ browser_login_enabled: true, browser_login_redirect_path: '/auth/ok' });
		expect(browserLoginOf(ctx.deps, 'secretario')).toMatchObject({
			enabled: true,
			redirectPath: '/auth/ok'
		});
	});

	it.each([
		['sin barra inicial', { browser_login_redirect_path: 'callback' }],
		['con consulta', { browser_login_redirect_path: '/cb?x=1' }],
		['con fragmento', { browser_login_redirect_path: '/cb#x' }],
		['demasiado largo', { browser_login_redirect_path: `/${'a'.repeat(100)}` }],
		['no booleano', { browser_login_enabled: 'si' }]
	])('rechaza un valor inválido: %s', (_name, overrides) => {
		expect(() => {
			change(overrides);
		}).toThrow(AppError);
		expect(browserLoginOf(ctx.deps, 'secretario')?.enabled).toBe(false);
	});

	it('mantiene las sobrescrituras numéricas existentes al convivir con las nuevas', () => {
		change({ ai_requests_per_minute: 20, browser_login_enabled: true });
		expect(browserLoginOf(ctx.deps, 'secretario')?.enabled).toBe(true);
	});
});
