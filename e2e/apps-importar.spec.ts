// Importación de una app por fichero de extremo a extremo (spec 005; IM-FR-05 a IM-FR-16, IM-FR-27, IM-FR-29): subir el fichero,
// revisar la vista previa, aprobar el dinero y confirmar, con y sin JavaScript. Usa la cuenta administradora compartida de
// `admin-account.ts` (un único administrador por base), por eso corre solo en chromium y en serie, como `admin-contenido`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { Page } from '@playwright/test';
import { ensureAdminAccount, loginAsAdmin } from './admin-account';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';

test.describe.configure({ mode: 'serial' });
test.use({ guardAllow: [/status of 400 \(Bad Request\)|__data\.json.*ERR_ABORTED/] });

test.beforeAll(async ({ baseURL }) => {
	await ensureAdminAccount(baseURL);
	const db = openDb();
	try {
		for (const model of ['e2e/modelo-uno', 'e2e/modelo-dos']) {
			db.prepare(
				`INSERT OR IGNORE INTO model_cache (model_id, pricing, modalities, supported_parameters, fetched_at)
				 VALUES (?, '{"inputPerMTokMicroUsd":1,"outputPerMTokMicroUsd":2}', '["text"]', '[]', ?)`
			).run(model, Date.now());
		}
	} finally {
		db.close();
	}
});

function openDb(): Database.Database {
	const path = readFileSync(join('test-results', 'e2e', 'db-path.txt'), 'utf8').trim();
	return new Database(path);
}

function fileFor(
	slug: string,
	overrides: Record<string, unknown> = {},
	proposal: Record<string, unknown> = { model: 'e2e/modelo-uno', max_cost_micro: 500_000 }
): string {
	return JSON.stringify({
		format_version: 1,
		app: {
			slug,
			name: 'App de la prueba E2E',
			client_types: ['desktop'],
			links: { landing: { type: 'internal' } }
		},
		sync_schema: { categories: { notes: { strategy: 'block' } } },
		operations: [
			{
				key: 'describe_prompt',
				name: 'Descripción de un prompt',
				kind: 'chat',
				temperature_milli: 300,
				max_output_tokens: 80,
				timeout_ms: 30_000,
				capabilities: { image_input: false, structured_output: false, tools: false },
				limits: { max_text_chars: 4000 },
				proposal
			}
		],
		...overrides
	});
}

function operationOf(slug: string) {
	const db = openDb();
	try {
		return db
			.prepare<[string], { active: number; model: string | null; max_cost_micro: number }>(
				`SELECT o.active, o.model, o.max_cost_micro FROM app_operations o JOIN apps a ON a.id = o.app_id
				 WHERE a.slug = ? AND o.key = 'describe_prompt'`
			)
			.get(slug);
	} finally {
		db.close();
	}
}

function secretarioOperations() {
	const db = openDb();
	try {
		return db
			.prepare<[], { key: string; model: string | null; max_cost_micro: number; active: number }>(
				`SELECT o.key, o.model, o.max_cost_micro, o.active FROM app_operations o JOIN apps a ON a.id = o.app_id
				 WHERE a.slug = 'secretario' ORDER BY o.key`
			)
			.all();
	} finally {
		db.close();
	}
}

async function uploadAndPreview(page: Page, content: string): Promise<void> {
	await page.goto('/admin/apps');
	await page.getByRole('link', { name: 'Importar una aplicación' }).click();
	await expect(
		page.getByRole('heading', { level: 1, name: 'Importar una aplicación' })
	).toBeVisible();
	await page.getByLabel('Fichero JSON').setInputFiles({
		name: 'app.json',
		mimeType: 'application/json',
		buffer: Buffer.from(content)
	});
	await page.getByRole('button', { name: 'Ver vista previa' }).click();
	await page.waitForLoadState('load');
}

async function approveAndImport(page: Page, slug: string): Promise<void> {
	await expect(page.getByText(`Se creará la app «${slug}».`)).toBeVisible();
	await page.getByLabel('Activa al importar').check();
	await page.getByLabel('Modelo', { exact: true }).fill('e2e/modelo-dos');
	await page.getByLabel(/^Tope de coste por operación/).fill('900000');
	await page.getByLabel(/^Motivo de la importación/).fill('Alta de la app desde el E2E');
	await page.getByRole('button', { name: 'Importar', exact: true }).click();
	await page.waitForLoadState('load');
}

test('[BE-FR-102/CA3] @IM-FR-12 subir el fichero, aprobar el dinero y confirmar crea la app con los valores del administrador', async ({
	page
}, testInfo) => {
	await loginAsAdmin(page);
	await uploadAndPreview(page, fileFor('e2e-importada'));
	await expect(page.getByText('Se añadirá')).toBeVisible();
	// La vista previa no ha escrito nada.
	expect(operationOf('e2e-importada')).toBeUndefined();
	for (const scheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		await checkAccessibility(page, testInfo);
	}
	await page.emulateMedia({ colorScheme: 'light' });

	await approveAndImport(page, 'e2e-importada');
	await expect(page).toHaveURL(/\/admin\/apps\/e2e-importada\?aviso=saved&auditoria=/);
	expect(operationOf('e2e-importada')).toEqual({
		active: 1,
		model: 'e2e/modelo-dos',
		max_cost_micro: 900_000
	});
});

test('[BE-FR-102/CA3] @IM-FR-13 un fichero con un modelo desconocido se corrige en la vista previa y no crea nada hasta confirmar', async ({
	page
}, testInfo) => {
	await loginAsAdmin(page);
	const text = fileFor('e2e-corregida', {}, { model: 'e2e/no-existe', max_cost_micro: 500_000 });
	await uploadAndPreview(page, text);
	await page.getByLabel('Motivo de la importación').fill('Corregir el modelo');
	await page.getByRole('button', { name: 'Importar', exact: true }).click();
	await page.waitForLoadState('load');
	await expect(page.getByText('Modelo desconocido', { exact: false }).first()).toBeVisible();
	await checkAccessibility(page, testInfo);
	expect(operationOf('e2e-corregida')).toBeUndefined();

	await page.getByLabel('Modelo', { exact: true }).fill('e2e/modelo-uno');
	await page.getByLabel(/^Motivo de la importación/).fill('Corregir el modelo');
	await page.getByRole('button', { name: 'Importar', exact: true }).click();
	await page.waitForLoadState('load');
	await expect(page).toHaveURL(/\/admin\/apps\/e2e-corregida\?aviso=saved/);
	expect(operationOf('e2e-corregida')).toMatchObject({ active: 0, model: 'e2e/modelo-uno' });
});

test('[BE-FR-101/CA3] @IM-FR-06 un fichero con un campo desconocido se rechaza con un mensaje y no crea nada', async ({
	page
}, testInfo) => {
	await loginAsAdmin(page);
	await uploadAndPreview(page, fileFor('e2e-rechazada', { extra: 1 }));
	await expect(page.getByText('No se ha podido leer el fichero')).toBeVisible();
	await expect(page.getByText('Campo desconocido', { exact: false })).toBeVisible();
	await checkAccessibility(page, testInfo);
	expect(operationOf('e2e-rechazada')).toBeUndefined();
});

test('[BE-FR-102/CA4] reimportar secretario solo añade las operaciones nuevas y deja las existentes como están', async ({
	page
}, testInfo) => {
	await loginAsAdmin(page);
	const before = secretarioOperations();
	const operation = (key: string) => ({
		key,
		name: key,
		kind: 'chat',
		max_output_tokens: 80,
		timeout_ms: 30_000,
		capabilities: { image_input: false, structured_output: false, tools: false },
		proposal: { model: 'e2e/modelo-uno', max_cost_micro: 500_000 }
	});
	const text = fileFor('secretario', {
		operations: [operation('improve'), operation('describe_prompt'), operation('describe_snippet')]
	});
	await uploadAndPreview(page, text);
	await expect(page.getByText('La app «secretario» ya existe.', { exact: false })).toBeVisible();
	await expect(page.getByText('Ya existe, no se toca')).toBeVisible();
	await expect(page.getByText('Se añadirá', { exact: true })).toHaveCount(2);
	await checkAccessibility(page, testInfo);
	await page.getByLabel(/^Motivo de la importación/).fill('Añadir las descripciones');
	await page.getByRole('button', { name: 'Importar', exact: true }).click();
	await page.waitForLoadState('load');
	await expect(page).toHaveURL(/\/admin\/apps\/secretario\?aviso=saved/);
	const after = secretarioOperations();
	expect(after.map((row) => row.key)).toEqual(
		[...before.map((row) => row.key), 'describe_prompt', 'describe_snippet'].sort()
	);
	expect(after.filter((row) => before.some((old) => old.key === row.key))).toEqual(before);
});

test('[BE-FR-101/CA3] @IM-FR-29 un JSON roto y un tope excesivo se explican en la pantalla y no crean nada', async ({
	page
}, testInfo) => {
	await loginAsAdmin(page);
	await uploadAndPreview(page, '{ esto no es JSON');
	await expect(page.getByText('No se ha podido leer el fichero')).toBeVisible();
	await expect(page.getByText('El contenido no es un JSON válido.')).toBeVisible();
	await checkAccessibility(page, testInfo);

	await uploadAndPreview(page, fileFor('e2e-tope'));
	await page.getByLabel('Modelo', { exact: true }).fill('e2e/modelo-uno');
	await page.getByLabel(/^Tope de coste por operación/).fill('999999999999');
	await page.getByLabel(/^Motivo de la importación/).fill('Tope excesivo');
	await page.getByRole('button', { name: 'Importar', exact: true }).click();
	await page.waitForLoadState('load');
	await expect(
		page.getByText('El tope de coste supera el máximo permitido.').first()
	).toBeVisible();
	await checkAccessibility(page, testInfo);
	expect(operationOf('e2e-tope')).toBeUndefined();
});

test.describe('sin JavaScript', () => {
	test.use({
		javaScriptEnabled: false,
		guardAllow: [/requestfailed: .*\(csp\)|status of 400 \(Bad Request\)/]
	});

	test('[BE-FR-102/CA6] @IM-FR-28 subir, previsualizar, editar y confirmar funciona entero sin JavaScript', async ({
		page
	}) => {
		await loginAsAdmin(page);
		await uploadAndPreview(page, fileFor('e2e-sin-js'));
		await approveAndImport(page, 'e2e-sin-js');
		await expect(page).toHaveURL(/\/admin\/apps\/e2e-sin-js\?aviso=saved&auditoria=/);
		expect(operationOf('e2e-sin-js')).toEqual({
			active: 1,
			model: 'e2e/modelo-dos',
			max_cost_micro: 900_000
		});
	});
});
