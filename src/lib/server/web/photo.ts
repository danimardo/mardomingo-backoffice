// Respuesta de una foto de perfil (spec 011): privada, revalidada en cada uso y sin que el navegador adivine el tipo.
import type { StoredPhoto } from '$lib/server/features/accounts';

export function photoResponse(photo: StoredPhoto | null, request: Request): Response {
	if (photo === null) {
		return new Response(null, { status: 404, headers: { 'cache-control': 'private, no-store' } });
	}
	const etag = `"${String(photo.updatedAt)}"`;
	const headers = {
		'cache-control': 'private, no-cache',
		etag,
		'x-content-type-options': 'nosniff'
	};
	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(new Uint8Array(photo.image), {
		status: 200,
		headers: {
			...headers,
			'content-type': 'image/webp',
			'content-length': String(photo.image.length)
		}
	});
}
