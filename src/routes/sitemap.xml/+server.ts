// `GET /sitemap.xml`: las páginas públicas canónicas, con la URL pública configurada (`PUBLIC_WEB_URL`).
import { getComposition } from '$lib/server/composition.cache';
import { sitemapXmlOf } from '$lib/server/web/seo';

export const GET = () =>
	new Response(sitemapXmlOf(getComposition().config.PUBLIC_WEB_URL), {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
