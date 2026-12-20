// `GET /robots.txt`: bloquea lo privado y anuncia el sitemap con la URL pública configurada (`PUBLIC_WEB_URL`).
import { getComposition } from '$lib/server/composition.cache';
import { robotsTxtOf } from '$lib/server/web/seo';

export const GET = () =>
	new Response(robotsTxtOf(getComposition().config.PUBLIC_WEB_URL), {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
