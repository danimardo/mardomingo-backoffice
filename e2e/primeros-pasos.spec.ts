// Tarjeta de primeros pasos (spec 011, BE-FR-129). Cada prueba crea su cuenta en la base del servidor E2E, sin pasar por el
// límite de altas por IP. La compra y la operación se prueban con SQLite real en los tests de integración.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import Database from 'better-sqlite3';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { checkAccessibility } from './fixtures/axe';
import { PASSWORD, uniqueEmail } from './outbox';

const APP_HEADERS = { 'x-app-id': 'secretario', 'x-app-version': '4.0.0' };

async function newAccount(): Promise<string> {
	const email = uniqueEmail('pasos');
	const id = `usr_pasos_${randomUUID().slice(0, 8)}`;
	const hash = await hashPassword(PASSWORD);
	const db = new Database(readFileSync(join('test-results', 'e2e', 'db-path.txt'), 'utf8'));
	try {
		const now = Date.now();
		db.prepare(
			`INSERT INTO user (id, name, email, email_verified, role, banned, email_normalized, created_at, updated_at)
			 VALUES (?, '', ?, 1, 'user', 0, ?, ?, ?)`
		).run(id, email, email, now, now);
		db.prepare(
			`INSERT INTO account (id, user_id, account_id, provider_id, password, created_at, updated_at)
			 VALUES (?, ?, ?, 'credential', ?, ?, ?)`
		).run(`acc_${id}`, id, id, hash, now, now);
	} finally {
		db.close();
	}
	return email;
}

async function login(page: Page, email: string): Promise<void> {
	await page.goto('/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page).toHaveURL(/\/panel$/);
}

const card = (page: Page) => page.getByRole('region', { name: 'Primeros pasos' });

test('[BE-FR-129/CA1] los pasos se marcan al entrar desde la app y la tarjeta cabe a 320 px', async ({
	page,
	request,
	baseURL
}, testInfo) => {
	const email = await newAccount();
	await login(page, email);
	await expect(card(page).getByRole('listitem')).toHaveCount(4);
	await expect(card(page).getByText('Hecho', { exact: true })).toHaveCount(0);

	const origin = (baseURL ?? 'http://localhost:7390').replace('localhost', '127.0.0.1');
	const response = await request.post(`${origin}/api/v1/auth/login`, {
		headers: { ...APP_HEADERS, 'x-device-name': 'E2E pasos' },
		data: { email, password: PASSWORD }
	});
	expect(response.status()).toBe(200);

	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto('/panel');
	await expect(card(page).getByText('Hecho', { exact: true })).toHaveCount(2);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
	await checkAccessibility(page, testInfo);
});

test.describe('sin JavaScript', () => {
	test.use({ javaScriptEnabled: false, guardAllow: [/requestfailed: .*\(csp\)/] });

	test('[BE-FR-129/CA2] cerrar la tarjeta es definitivo', async ({ page }) => {
		const email = await newAccount();
		await login(page, email);

		await card(page).getByRole('button', { name: 'No mostrar más' }).click();

		await expect(page).toHaveURL(/\/panel$/);
		await expect(card(page)).toHaveCount(0);
		await page.reload();
		await expect(card(page)).toHaveCount(0);
	});
});
