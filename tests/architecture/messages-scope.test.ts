// Textos y ámbito de módulo (spec 007, BE-FR-117; ARCHITECTURE.md, fila de Paraglide): un mensaje evaluado al cargar un
// módulo queda fijado en un idioma para todas las peticiones. Solo se llama a `m.clave()` dentro de una función.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { sourceFiles } from './source';

const MESSAGES_MODULE = /(^|\/)paraglide\/messages(\.js)?$/;
/** Métodos que ejecutan en el acto la función que reciben. */
const IMMEDIATE_CALLBACKS: readonly string[] = Object.freeze([
	'every',
	'filter',
	'find',
	'flatMap',
	'forEach',
	'from',
	'map',
	'reduce',
	'some',
	'sort'
]);
const MODULE_SCRIPT = /<script[^>]*\smodule[\s>][^>]*>?([\s\S]*?)<\/script>/g;

function parse(path: string, text: string): ts.SourceFile {
	return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

/** En un `.svelte` solo el `<script module>` es de módulo: el de instancia se ejecuta en cada pintado. */
function moduleLevelSources(): { path: string; ast: ts.SourceFile }[] {
	return sourceFiles().map(({ path, ast }) => {
		if (!path.endsWith('.svelte')) return { path, ast };
		const blocks = [...readFileSync(path, 'utf8').matchAll(MODULE_SCRIPT)];
		return { path, ast: parse(path, blocks.map((block) => block[1] ?? '').join('\n')) };
	});
}

/** Nombres por los que el fichero llama a los mensajes: el espacio de nombres (`m`) o mensajes sueltos. */
function messageBindings(ast: ts.SourceFile): Set<string> {
	const names = new Set<string>();
	for (const statement of ast.statements) {
		if (!ts.isImportDeclaration(statement)) continue;
		const specifier = statement.moduleSpecifier;
		if (!ts.isStringLiteral(specifier) || !MESSAGES_MODULE.test(specifier.text)) continue;
		if (statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword) continue;
		const bindings = statement.importClause?.namedBindings;
		if (bindings === undefined) continue;
		if (ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
		else for (const element of bindings.elements) names.add(element.name.text);
	}
	return names;
}

/** `true` si la función no se ejecuta al cargar el módulo. */
function isDeferred(node: ts.Node): boolean {
	if (!ts.isFunctionLike(node)) return false;
	let outer: ts.Node = node.parent;
	while (ts.isParenthesizedExpression(outer)) outer = outer.parent;
	if (!ts.isCallExpression(outer)) return true;
	const callee = outer.expression;
	// Invocada en el sitio, o entregada a un método que la ejecuta ya.
	if (!outer.arguments.some((argument) => argument === node)) return false;
	return !(ts.isPropertyAccessExpression(callee) && IMMEDIATE_CALLBACKS.includes(callee.name.text));
}

function moduleLevelCalls(path: string, ast: ts.SourceFile): string[] {
	const names = messageBindings(ast);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		if (isDeferred(node)) return;
		if (ts.isCallExpression(node)) {
			let callee: ts.Expression = node.expression;
			while (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) {
				callee = callee.expression;
			}
			if (ts.isIdentifier(callee) && names.has(callee.text)) {
				const { line } = ast.getLineAndCharacterOfPosition(node.getStart());
				found.push(`${path}:${String(line + 1)} ${node.expression.getText()}`);
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(ast);
	return found;
}

describe('mensajes a nivel de módulo', () => {
	const IMPORT = "import * as m from '$lib/paraglide/messages.js';\n";

	it.each([
		'const A = m.a();',
		'const A = { b: m.a() };',
		'const A = ["x"].map(() => m.a());',
		'const A = (() => m.a())();'
	])('detecta %s', (code) => {
		expect(moduleLevelCalls('x.ts', parse('x.ts', IMPORT + code))).toHaveLength(1);
	});

	it.each([
		'const A = () => m.a();',
		'const A = Object.freeze({ b: () => m.a(), c: m.a });',
		'function f() { return ["x"].map(() => m.a()); }',
		'z.string().refine(Boolean, { error: () => m.a() });'
	])('admite %s', (code) => {
		expect(moduleLevelCalls('x.ts', parse('x.ts', IMPORT + code))).toHaveLength(0);
	});

	it('ningún módulo de src/ evalúa un mensaje al cargarse', () => {
		const offenders = moduleLevelSources().flatMap(({ path, ast }) => moduleLevelCalls(path, ast));
		expect(offenders).toEqual([]);
	});
});
