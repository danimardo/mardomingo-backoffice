// Precarga del servidor E2E: hace de proxy inverso y anuncia `http` en `X-Forwarded-Proto`. Sin ella, adapter-node supone
// `https` y la cookie de idioma sale `Secure`, que WebKit descarta en `http://localhost`. `ORIGIN` no sirve: fija también el
// host y rompe la separación entre la API (127.0.0.1) y la web (localhost).
import { Server } from 'node:http';

const emit = Server.prototype.emit;

Server.prototype.emit = function (event, ...args) {
	if (event === 'request') args[0].headers['x-forwarded-proto'] ??= 'http';
	return emit.call(this, event, ...args);
};
