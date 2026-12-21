import { describe, expect, it } from 'vitest';
import { parseLoopbackRedirect, redirectWith } from './redirect-uri';

const PATH = '/callback';

describe('parseLoopbackRedirect (OA-FR-03)', () => {
	it('acepta el bucle local IPv4 e IPv6 con puerto y el camino exacto', () => {
		expect(parseLoopbackRedirect('http://127.0.0.1:49731/callback', PATH)).toEqual({
			uri: 'http://127.0.0.1:49731/callback',
			host: '127.0.0.1',
			port: 49731
		});
		expect(parseLoopbackRedirect('http://[::1]:49731/callback', PATH)?.host).toBe('[::1]');
		expect(parseLoopbackRedirect('http://127.0.0.1:1024/callback', PATH)?.port).toBe(1024);
		expect(parseLoopbackRedirect('http://127.0.0.1:65535/callback', PATH)?.port).toBe(65535);
	});

	it.each([
		['localhost', 'http://localhost:49731/callback'],
		['https', 'https://127.0.0.1:49731/callback'],
		['0.0.0.0', 'http://0.0.0.0:49731/callback'],
		['otra IP de bucle', 'http://127.0.0.2:49731/callback'],
		['puerto bajo', 'http://127.0.0.1:1023/callback'],
		['puerto 80', 'http://127.0.0.1:80/callback'],
		['puerto alto', 'http://127.0.0.1:65536/callback'],
		['sin puerto', 'http://127.0.0.1/callback'],
		['puerto con cero a la izquierda', 'http://127.0.0.1:01234/callback'],
		['camino distinto', 'http://127.0.0.1:49731/otro'],
		['camino con barra final', 'http://127.0.0.1:49731/callback/'],
		['camino con ..', 'http://127.0.0.1:49731/callback/../x'],
		['camino con %2e', 'http://127.0.0.1:49731/%2e%2e/callback'],
		['camino en mayúsculas', 'http://127.0.0.1:49731/Callback'],
		['consulta', 'http://127.0.0.1:49731/callback?x=1'],
		['fragmento', 'http://127.0.0.1:49731/callback#x'],
		['credenciales', 'http://user:pass@127.0.0.1:49731/callback'],
		['subdominio', 'http://evil.127.0.0.1:49731/callback'],
		['comodín', 'http://127.0.0.1:*/callback'],
		['IPv4 mapeada en IPv6', 'http://[::ffff:127.0.0.1]:49731/callback'],
		['IPv6 sin corchetes', 'http://::1:49731/callback'],
		['mal formada', 'http//127.0.0.1:49731/callback'],
		['con espacio', ' http://127.0.0.1:49731/callback'],
		['vacía', '']
	])('rechaza %s', (_name, value) => {
		expect(parseLoopbackRedirect(value, PATH)).toBeNull();
	});

	it('rechaza un camino permitido que no empieza por /', () => {
		expect(parseLoopbackRedirect('http://127.0.0.1:49731/callback', 'callback')).toBeNull();
	});

	it('usa el camino que fija la app', () => {
		expect(parseLoopbackRedirect('http://127.0.0.1:49731/auth/ok', '/auth/ok')).not.toBeNull();
		expect(parseLoopbackRedirect('http://127.0.0.1:49731/callback', '/auth/ok')).toBeNull();
	});
});

describe('redirectWith', () => {
	it('añade los parámetros codificados', () => {
		expect(redirectWith('http://127.0.0.1:49731/callback', { code: 'a-b_c', state: 'x.y~z' })).toBe(
			'http://127.0.0.1:49731/callback?code=a-b_c&state=x.y~z'
		);
	});
});
