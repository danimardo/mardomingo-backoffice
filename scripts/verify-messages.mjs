// Comprobación de textos (spec 007, ID-FR-008; contracts/locale.md). Para cada idioma activo (`locales` de
// `project.inlang/settings.json`) falla si:
//   a) falta una clave del idioma base que no sea solo de administración, o sobra una que el base no tiene;
//   b) las variables de un texto no son las del original;
//   c) un plural no tiene la forma general, también en el idioma base. En el formato de inlang la forma general es `*`:
//      `other` es una categoría más de `Intl.PluralRules` y no recoge, por ejemplo, el `many` del español o del francés.
// Uso: node scripts/verify-messages.mjs [--root <directorio>]   (`--root` solo para las pruebas del propio script)
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Prefijos de claves que solo usa la administración, que se muestra siempre en español (ID-FR-002). */
const ADMIN_ONLY_PREFIXES = ['admin_'];

const PLACEHOLDER = /\{([A-Za-z_]\w*)\}/g;
const INPUT = /^input\s+([A-Za-z_]\w*)/;
const LOCAL = /^local\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)(?:\s*:\s*(\w+))?/;

const rootArg = process.argv.indexOf('--root');
const ROOT =
	rootArg === -1 ? join(import.meta.dirname, '..') : resolve(process.argv[rootArg + 1] ?? '.');

const readJson = (...path) => JSON.parse(readFileSync(join(ROOT, ...path), 'utf8'));

/** Variables que necesita un mensaje (texto o lista de variantes) y sus selectores de plural sin forma general. */
function analyse(message) {
	const variables = new Set();
	const incomplete = [];
	const variants = typeof message === 'string' ? [{ match: { '': message } }] : message;
	for (const { declarations = [], match = {} } of variants) {
		const locals = new Set();
		const plurals = [];
		for (const declaration of declarations) {
			const input = INPUT.exec(declaration);
			if (input !== null) variables.add(input[1]);
			const local = LOCAL.exec(declaration);
			if (local === null) continue;
			locals.add(local[1]);
			variables.add(local[2]);
			if (local[3] === 'plural') plurals.push(local[1]);
		}
		for (const text of Object.values(match)) {
			for (const [, name] of String(text).matchAll(PLACEHOLDER)) {
				if (!locals.has(name)) variables.add(name);
			}
		}
		const conditions = Object.keys(match).flatMap((key) => key.split(',').map((c) => c.trim()));
		for (const selector of plurals) {
			if (!conditions.includes(`${selector}=*`)) {
				incomplete.push(selector);
			}
		}
	}
	return { variables: [...variables].sort().join(', '), incomplete };
}

function messagesOf(locale, errors) {
	try {
		const messages = readJson('messages', `${locale}.json`);
		delete messages.$schema;
		return messages;
	} catch (cause) {
		errors.push(`${locale}: no se puede leer messages/${locale}.json (${cause.message})`);
		return null;
	}
}

const { baseLocale, locales } = readJson('project.inlang', 'settings.json');
const errors = [];
const base = messagesOf(baseLocale, errors) ?? {};

for (const locale of locales) {
	const messages = locale === baseLocale ? base : messagesOf(locale, errors);
	if (messages === null) continue;
	for (const [key, message] of Object.entries(messages)) {
		if (!Object.hasOwn(base, key)) {
			errors.push(`${locale}: sobra «${key}», que no está en ${baseLocale}`);
			continue;
		}
		const found = analyse(message);
		for (const selector of found.incomplete) {
			errors.push(`${locale}: «${key}» no tiene la forma general «*» en ${selector}`);
		}
		const expected = analyse(base[key]).variables;
		if (found.variables !== expected) {
			errors.push(
				`${locale}: «${key}» tiene otras variables (${found.variables || 'ninguna'}; se esperaban ${expected || 'ninguna'})`
			);
		}
	}
	for (const key of Object.keys(base)) {
		const adminOnly = ADMIN_ONLY_PREFIXES.some((prefix) => key.startsWith(prefix));
		if (!adminOnly && !Object.hasOwn(messages, key)) errors.push(`${locale}: falta «${key}»`);
	}
}

if (errors.length > 0) {
	console.error(`Textos incompletos (${errors.length} problema(s)):`);
	for (const error of errors) console.error(`  - ${error}`);
	process.exit(1);
}
console.log(`Textos completos en: ${locales.join(', ')}.`);
