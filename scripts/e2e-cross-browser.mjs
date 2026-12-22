// Matriz de navegadores (T072, spec 004): una ejecución de Playwright por proyecto, en serie, cada una con su propio
// servidor y su propia base. Con un servidor compartido, los navegadores sumaban sus peticiones contra los límites de
// producción por IP (p. ej. 5 recuperaciones de contraseña por hora) y los últimos fallaban. Ningún límite cambia.
// Ejecuta todos los navegadores aunque uno falle y termina con error si alguno falló. Los argumentos extra pasan a
// Playwright (p. ej. `pnpm test:e2e:cross-browser --grep @critical`). Requiere `pnpm build`.
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join } from 'node:path';

const PROJECTS = ['chromium', 'firefox', 'webkit', 'mobile-webkit'];
/** Puertos del servidor de pruebas y del simulador de Turnstile (`playwright.config.ts`, `e2e/constants.ts`). */
const PORTS = [7390, 7391];
const extraArguments = process.argv.slice(2);

/** `true` si nadie escucha en el puerto. */
function isFree(port) {
	return new Promise((resolve) => {
		const probe = createServer();
		probe.once('error', () => resolve(false));
		probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
	});
}

const results = [];
for (const project of PROJECTS) {
	for (const port of PORTS) {
		// Playwright reutilizaría un servidor que ya estuviera escuchando, con la base y los contadores de otra ejecución.
		if (!(await isFree(port))) {
			console.error(`El puerto ${String(port)} está ocupado: detén ese proceso antes de seguir.`);
			process.exit(1);
		}
	}
	const started = Date.now();
	const run = spawnSync(
		process.execPath,
		[
			join('node_modules', '@playwright', 'test', 'cli.js'),
			'test',
			`--project=${project}`,
			`--output=${join('test-results', 'e2e', `artifacts-${project}`)}`,
			...extraArguments
		],
		{
			stdio: 'inherit',
			env: {
				...process.env,
				PLAYWRIGHT_HTML_OUTPUT_DIR: join('test-results', 'e2e', `report-${project}`)
			}
		}
	);
	results.push({ project, ok: run.status === 0, minutes: (Date.now() - started) / 60_000 });
}

console.log('\nMatriz de navegadores:');
for (const { project, ok, minutes } of results) {
	console.log(`  ${project}: ${ok ? 'pasa' : 'FALLA'} (${minutes.toFixed(1)} min)`);
}
process.exit(results.every((result) => result.ok) ? 0 : 1);
