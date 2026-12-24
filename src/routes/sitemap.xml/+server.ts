// `GET /sitemap.xml`: las páginas públicas canónicas, con la URL pública configurada (`PUBLIC_WEB_URL`).
import { getComposition } from '$lib/server/composition.cache';
import { enabledLocales } from '$lib/server/web/locale';
import { sitemapXmlOf } from '$lib/server/web/seo';

export const GET = () =>
	new Response(sitemapXmlOf(getComposition().config.PUBLIC_WEB_URL, enabledLocales()), {
		headers: {
			'content-type': 'application/xml; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
