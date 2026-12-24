// Pruebas de `scripts/verify-messages.mjs` (spec 007, ID-FR-008; BE-FR-117): cada idioma activo tiene todos los textos no
// administrativos, con las mismas variables y con la forma `other` en los plurales. Cada caso monta un proyecto mínimo en
// una carpeta temporal y ejecuta el script con `--root`, como lo ejecutaría el CI.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = join(import.meta.dirname, '..', '..', 'scripts', 'verify-messages.mjs');

const roots: string[] = [];

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function plural(one: string, other: string | null): unknown {
	return [
		{
			declarations: ['input count', 'local countPlural = count: plural'],
			selectors: ['countPlural'],
			match: {
				'countPlural=one': one,
				...(other === null ? {} : { 'countPlural=*': other })
			}
		}
	];
}

const BASE = {
	$schema: 'https://inlang.com/schema/inlang-message-format',
	home_greeting: 'Hola, {name}',
	home_items: plural('{count} paquete', '{count} paquetes'),
	admin_title: 'Administración'
};

const ENGLISH = {
	home_greeting: 'Hello, {name}',
	home_items: plural('{count} pack', '{count} packs')
};

function run(
	messages: Record<string, unknown>,
	locales: string[] = Object.keys(messages)
): { status: number | null; output: string } {
	const root = mkdtempSync(join(tmpdir(), 'verify-messages-'));
	roots.push(root);
	mkdirSync(join(root, 'project.inlang'));
	mkdirSync(join(root, 'messages'));
	writeFileSync(
		join(root, 'project.inlang', 'settings.json'),
		JSON.stringify({ baseLocale: 'es', locales })
	);
	for (const [locale, content] of Object.entries(messages)) {
		writeFileSync(join(root, 'messages', `${locale}.json`), JSON.stringify(content));
	}
	const result = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
	return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe('[ID-FR-008] verify-messages', () => {
	it('pasa con todos los textos, sin exigir los de administración', () => {
		expect(run({ es: BASE, en: ENGLISH }).status).toBe(0);
	});

	it('no mira los idiomas sin activar', () => {
		expect(run({ es: BASE, en: {} }, ['es']).status).toBe(0);
	});

	it('falla si falta una clave', () => {
		const result = run({ es: BASE, en: { home_greeting: 'Hello, {name}' } });
		expect(result.status).toBe(1);
		expect(result.output).toContain('en: falta «home_items»');
	});

	it('falla si cambia una variable', () => {
		const result = run({ es: BASE, en: { ...ENGLISH, home_greeting: 'Hello, {nombre}' } });
		expect(result.status).toBe(1);
		expect(result.output).toContain('en: «home_greeting» tiene otras variables');
	});

	it.each(['es', 'en'])('falla si un plural de %s no tiene la forma general', (locale) => {
		const broken = plural('{count}', null);
		const result = run({
			es: locale === 'es' ? { ...BASE, home_items: broken } : BASE,
			en: locale === 'en' ? { ...ENGLISH, home_items: broken } : ENGLISH
		});
		expect(result.status).toBe(1);
		expect(result.output).toContain(`${locale}: «home_items» no tiene la forma general`);
	});

	it('«other» no basta como forma general', () => {
		const items = [
			{
				declarations: ['input count', 'local countPlural = count: plural'],
				selectors: ['countPlural'],
				match: { 'countPlural=one': '{count}', 'countPlural=other': '{count}' }
			}
		];
		const result = run({ es: { ...BASE, home_items: items }, en: ENGLISH });
		expect(result.status).toBe(1);
		expect(result.output).toContain('es: «home_items» no tiene la forma general');
	});

	it('falla si sobra una clave', () => {
		const result = run({ es: BASE, en: { ...ENGLISH, home_old: 'Old' } });
		expect(result.status).toBe(1);
		expect(result.output).toContain('en: sobra «home_old»');
	});

	it('falla si un idioma activo no tiene fichero', () => {
		const result = run({ es: BASE }, ['es', 'en']);
		expect(result.status).toBe(1);
		expect(result.output).toContain('en: no se puede leer');
	});
});
