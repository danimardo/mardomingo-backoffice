// Ningún campo sin ayuda (spec 011, AY-FR-010; research R3). Falla si un componente de campo no lleva `help`, si un control
// nativo no tiene su `FieldHelp`, o si sobra una entrada en `src/lib/help/`. «Apunta a una ayuda inexistente» lo cubre TypeScript.
// Lista cerrada de exclusiones (D1): controles ocultos, botones (incluido el selector de tema y el de idioma).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'svelte/compiler';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const FIELD_COMPONENTS: readonly string[] = Object.freeze([
	'Checkbox',
	'CheckboxGroup',
	'FileField',
	'OptionGroup',
	'PasswordField',
	'Select',
	'Textarea',
	'TextField'
]);

/** Los propios componentes de campo: su control nativo recibe la ayuda por `help` (lo prueban sus tests de componente). */
const FIELD_SOURCES: readonly string[] = Object.freeze(
	[...FIELD_COMPONENTS, 'TranslationFields'].map((name) => `src/lib/components/ui/${name}.svelte`)
);

const NOT_A_FIELD: readonly string[] = Object.freeze(['hidden', 'submit', 'button', 'reset']);

/** Ficheros todavía sin ayudas (lotes 1 a 3). Solo puede menguar: falla si uno ya cumple o ya no existe. */
const PENDING: readonly string[] = Object.freeze([
	'src/lib/components/accounts/LoginForm.svelte',
	'src/lib/components/accounts/RegisterForm.svelte',
	'src/lib/components/accounts/ResetForm.svelte',
	'src/lib/components/admin/TranslationsForm.svelte',
	'src/lib/components/layout/CurrencyForm.svelte',
	'src/lib/components/legal/PendingAcceptancesBanner.svelte',
	'src/lib/components/payments/BillingFields.svelte',
	'src/lib/components/payments/PurchaseStep.svelte',
	'src/lib/components/privacy/DeleteAccountForm.svelte',
	'src/routes/(web)/(public)/autorizar/[id]/+page.svelte',
	'src/routes/(web)/(public)/invitacion/+page.svelte',
	'src/routes/(web)/(public)/verificar/reenviar/+page.svelte',
	'src/routes/(web)/admin/anuncios/+page.svelte',
	'src/routes/(web)/admin/auditoria/+page.svelte',
	'src/routes/(web)/admin/economia/+page.svelte',
	'src/routes/(web)/admin/estadisticas/+page.svelte',
	'src/routes/(web)/admin/facturacion/+page.svelte',
	'src/routes/(web)/admin/legal/+page.svelte',
	'src/routes/(web)/admin/protecciones/+page.svelte',
	'src/routes/(web)/admin/usuarios/[userId]/+page.svelte',
	'src/routes/(web)/admin/usuarios/[userId]/ajuste/+page.svelte',
	'src/routes/(web)/admin/usuarios/[userId]/pagos/[paymentId]/reembolso/+page.svelte',
	'src/routes/(web)/admin/usuarios/+page.svelte',
	'src/routes/(web)/admin/usuarios/invitaciones/[id]/+page.svelte',
	'src/routes/(web)/admin/usuarios/invitar/+page.svelte',
	'src/routes/(web)/panel/consumo/+page.svelte',
	'src/routes/(web)/panel/facturas/+page.svelte',
	'src/routes/(web)/panel/movimientos/+page.svelte',
	'src/routes/(web)/panel/perfil/+page.svelte'
]);

interface AttributeNode {
	readonly type: string;
	readonly name?: string;
	readonly start: number;
	readonly end: number;
	readonly value?: unknown;
}

interface TemplateNode {
	readonly type: string;
	readonly name: string;
	readonly start: number;
	readonly attributes: readonly AttributeNode[];
}

function walk(dir: string, found: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		if (entry === 'paraglide' || entry === 'design-catalog') continue;
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walk(full, found);
		else found.push(relative('.', full).split(sep).join('/'));
	}
	return found;
}

function isTemplateNode(node: object): node is TemplateNode {
	return (
		'type' in node &&
		(node.type === 'Component' || node.type === 'RegularElement') &&
		'name' in node &&
		'attributes' in node &&
		'start' in node
	);
}

function elements(node: unknown, found: TemplateNode[] = []): TemplateNode[] {
	if (Array.isArray(node)) {
		for (const child of node) elements(child, found);
		return found;
	}
	if (typeof node !== 'object' || node === null) return found;
	if (isTemplateNode(node)) found.push(node);
	for (const value of Object.values(node)) elements(value, found);
	return found;
}

const attribute = (node: TemplateNode, name: string): AttributeNode | undefined =>
	node.attributes.find((item) => item.type === 'Attribute' && item.name === name);

/** El valor tal como está escrito, sin comillas ni llaves: compara `id="a"` con `id="a"` e `id={x}` con `{x}`. */
function written(source: string, node: TemplateNode, name: string): string | undefined {
	const found = attribute(node, name);
	if (found === undefined) return undefined;
	return source
		.slice(found.start, found.end)
		.replace(new RegExp(`^${name}=`), '')
		.replace(/^["{]+|["}]+$/g, '');
}

export function problemsOf(path: string, source: string): string[] {
	const found = elements(parse(source, { modern: true }).fragment);
	const line = (node: TemplateNode): string =>
		`${path}:${String(source.slice(0, node.start).split('\n').length)}`;
	const helped = new Set(
		found
			.filter((node) => node.type === 'Component' && node.name === 'FieldHelp')
			.map((node) => written(source, node, 'id'))
	);
	const problems: string[] = [];
	for (const node of found) {
		if (node.type === 'Component') {
			if (!FIELD_COMPONENTS.includes(node.name)) continue;
			if (attribute(node, 'help') === undefined) {
				problems.push(`${line(node)} <${node.name}> sin help`);
			} else if (node.name === 'Checkbox' && attribute(node, 'helpSubject') === undefined) {
				problems.push(`${line(node)} <Checkbox> sin helpSubject`);
			}
			continue;
		}
		if (!['input', 'select', 'textarea'].includes(node.name)) continue;
		if (FIELD_SOURCES.includes(path)) continue;
		if (NOT_A_FIELD.includes(written(source, node, 'type') ?? '')) continue;
		const id = written(source, node, 'id');
		if (id === undefined || !helped.has(id)) {
			problems.push(`${line(node)} <${node.name}> sin FieldHelp para su id`);
		}
	}
	return problems;
}

const svelteFiles = [...walk('src/routes'), ...walk('src/lib/components')].filter((file) =>
	file.endsWith('.svelte')
);
const problems = new Map(
	svelteFiles.map((file) => [file, problemsOf(file, readFileSync(file, 'utf8'))])
);

/** Funciones exportadas por `src/lib/help/` y los ficheros que las usan (`help.nombre` o import por nombre). */
function unusedHelp(): string[] {
	const modules = walk('src/lib/help').filter(
		(file) => file.endsWith('.ts') && !file.endsWith('.test.ts')
	);
	const users = walk('src')
		.filter((file) => /\.(svelte|ts)$/.test(file) && !/\.test\.ts$/.test(file))
		.map((file) => ({ file, text: readFileSync(file, 'utf8') }));
	return modules.flatMap((module) => {
		const name = module.replace(/^src\/lib\/help\/|\.ts$/g, '');
		const ast = ts.createSourceFile(module, readFileSync(module, 'utf8'), ts.ScriptTarget.Latest);
		const exported = ast.statements.flatMap((statement) => {
			const isExported =
				ts.canHaveModifiers(statement) &&
				ts.getModifiers(statement)?.some((item) => item.kind === ts.SyntaxKind.ExportKeyword);
			if (isExported !== true) return [];
			if (ts.isFunctionDeclaration(statement)) return [statement.name?.text ?? ''];
			if (!ts.isVariableStatement(statement)) return [];
			return statement.declarationList.declarations.map((item) =>
				ts.isIdentifier(item.name) ? item.name.text : ''
			);
		});
		const importers = users.filter(({ text }) => text.includes(`$lib/help/${name}'`));
		return exported
			.filter((entry) => {
				const reference = new RegExp(`\\b${entry}\\b`);
				const own = readFileSync(module, 'utf8').match(new RegExp(`\\b${entry}\\b`, 'g'));
				return !importers.some(({ text }) => reference.test(text)) && (own?.length ?? 0) < 2;
			})
			.map((entry) => `${module}: «${entry}» no se usa`);
	});
}

describe('ayudas de los campos', () => {
	it.each([
		['<TextField id="a" />', 1],
		['<Checkbox id="a" help={h} />', 1],
		['<TextField id="a" help={h} />', 0],
		['<input id="a" type="text" />', 1],
		['<input id="a" type="text" /><FieldHelp id="a" />', 0],
		['<input id={x} type="file" /><FieldHelp id={x} />', 0],
		['<input type="hidden" name="a" /><button>x</button>', 0]
	])('%s', (source, expected) => {
		expect(problemsOf('x.svelte', source)).toHaveLength(expected);
	});

	it('todo campo tiene ayuda', () => {
		const offenders = svelteFiles
			.filter((file) => !PENDING.includes(file))
			.flatMap((file) => problems.get(file) ?? []);
		expect(offenders).toEqual([]);
	});

	it('la lista de pendientes solo tiene ficheros que existen y aún no cumplen', () => {
		expect(PENDING.filter((file) => (problems.get(file)?.length ?? 0) === 0)).toEqual([]);
	});

	it('no sobra ninguna ayuda en src/lib/help/', () => {
		expect(unusedHelp()).toEqual([]);
	});
});
