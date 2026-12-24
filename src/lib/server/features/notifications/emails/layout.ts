// Layout común de los emails de la cuenta (BE-FR-58, FR-098): funciones puras que devuelven `{ subject, text, html }`
// con los textos de Paraglide. Texto plano completo (el enlace también va visible), pie con el email de soporte y
// `color-scheme light dark`. Ningún dato dinámico llega al HTML sin escapar.
import * as m from '$lib/paraglide/messages.js';
import { messageLocaleOf } from '$lib/server/shared/locales';
import type { Locale } from '$lib/shared/locale';
import tokensCss from '$lib/design-system/tokens.css?raw';

/** Valor de un token de email de `tokens.css` (`--email-*`); falla al cargar si falta, nunca en silencio. */
function emailToken(name: string): string {
	const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(tokensCss);
	if (match?.[1] === undefined) throw new Error(`falta el token de email --${name} en tokens.css`);
	return match[1];
}

const ACTION_BG = emailToken('email-action-bg');
const ACTION_TEXT = emailToken('email-action-text');
const DARK_BG = emailToken('email-dark-bg');
const DARK_TEXT = emailToken('email-dark-text');

export interface EmailContent {
	readonly subject: string;
	readonly text: string;
	readonly html: string;
}

export interface EmailAction {
	readonly label: string;
	readonly url: string;
	readonly fallback: string;
}

export interface LayoutInput {
	/** Idioma del destinatario: textos fijos y `lang` del HTML. */
	readonly locale: Locale;
	readonly subject: string;
	readonly lead: string;
	readonly action?: EmailAction;
	/** Párrafos que siguen al primero, antes de la acción. */
	readonly paragraphs?: readonly string[];
	/** Texto escrito por una persona: se presenta citado, separado de lo que dice la plataforma. */
	readonly quote?: { readonly label: string; readonly text: string };
	/** Párrafos tras la acción. */
	readonly closing?: readonly string[];
	/** Nombre visible de la app cuando el email se refiere a una (BE-FR-64 CA3); `null` en la web. */
	readonly appName: string | null;
	readonly supportEmail: string;
}

const ESCAPES: Readonly<Record<string, string>> = Object.freeze({
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
});

/** Escapa el texto para HTML. Se aplica a cualquier valor que venga de fuera (nombre de app, email, enlace). */
export function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

export function renderLayout(input: LayoutInput): EmailContent {
	const options = { locale: messageLocaleOf(input.locale) };
	const appLine =
		input.appName === null ? [] : [m.notifications_app_line({ app: input.appName }, options)];
	const actionText =
		input.action === undefined
			? []
			: [
					m.notifications_action_line({ label: input.action.label, url: input.action.url }, options)
				];
	const footer = [
		m.notifications_footer_brand({}, options),
		m.notifications_footer_support({ email: input.supportEmail }, options),
		m.notifications_footer_automatic({}, options)
	];
	const paragraphs = input.paragraphs ?? [];
	const closing = input.closing ?? [];
	const quoteText =
		input.quote === undefined
			? []
			: [
					'',
					input.quote.label,
					...input.quote.text.split(/\r\n|\r|\n/).map((line) => `> ${line}`),
					''
				];
	const text = [
		input.lead,
		...paragraphs,
		...appLine,
		...quoteText,
		...actionText,
		...closing,
		'',
		...footer
	].join('\n');

	const actionHtml =
		input.action === undefined
			? ''
			: `<p><a href="${escapeHtml(input.action.url)}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:${ACTION_BG};color:${ACTION_TEXT};text-decoration:none;">${escapeHtml(input.action.label)}</a></p>` +
				`<p>${escapeHtml(input.action.fallback)}<br><a href="${escapeHtml(input.action.url)}">${escapeHtml(input.action.url)}</a></p>`;
	const appHtml = appLine.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
	const htmlParagraphs = (lines: readonly string[]) =>
		lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
	const quoteHtml =
		input.quote === undefined
			? ''
			: `<p>${escapeHtml(input.quote.label)}</p>` +
				`<blockquote style="margin:0;padding:0 0 0 12px;border-left:3px solid ${ACTION_BG};white-space:pre-wrap;">${escapeHtml(input.quote.text)}</blockquote>`;
	const html =
		`<!doctype html><html lang="${input.locale}"><head><meta charset="utf-8">` +
		'<meta name="color-scheme" content="light dark">' +
		'<meta name="supported-color-schemes" content="light dark">' +
		`<title>${escapeHtml(input.subject)}</title>` +
		`<style>@media (prefers-color-scheme: dark){body{background:${DARK_BG} !important;color:${DARK_TEXT} !important;}}</style></head>` +
		'<body style="margin:0;padding:24px;font-family:system-ui,sans-serif;line-height:1.5;">' +
		`<h1 style="font-size:1.25rem;">${escapeHtml(input.subject)}</h1>` +
		`<p>${escapeHtml(input.lead)}</p>${htmlParagraphs(paragraphs)}${appHtml}${quoteHtml}${actionHtml}${htmlParagraphs(closing)}` +
		`<hr><p style="font-size:0.875rem;">${footer.map(escapeHtml).join('<br>')}</p>` +
		'</body></html>';

	return { subject: input.subject, text, html };
}
