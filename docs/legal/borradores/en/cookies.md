> DRAFT: NOT IN FORCE. Pending legal review (Historias.md §12, decision 4). Not published and not shown to users. Translation of the Spanish draft in `../cookies.md`; the Spanish text is the binding one.

# Cuenta Mardomingo Cookie Policy

Draft version: 0.1 (translated on 2026-12-24). Key `cookies`. Route: `/cookies`.

## 1. What cookies are

Cookies are small files that a website stores in your browser. They let the website remember something from one page to another or between visits.

## 2. Which cookies we use

We only use technical cookies, that is, cookies that are strictly necessary for the website to work or that remember a preference you choose.

| Name                                                                                        | What it is for                                                                                                                                                                                                                                                                    | Duration                                                                                                     | Attributes                                                              |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `better-auth.session_token` (over HTTPS it appears as `__Secure-better-auth.session_token`) | Keeps you signed in on the website. It is set by the website itself.                                                                                                                                                                                                              | 30 days from last use. It is renewed with use, once more than 24 hours have passed since the last renewal.   | `HttpOnly`, `Secure`, `SameSite=Lax`. Only on `backend.mardomingo.com`. |
| `mdm_theme`                                                                                 | Remembers your theme choice. Value `light` or `dark`; if it does not exist, the system theme is followed.                                                                                                                                                                         | 1 year [VERIFICAR TÉCNICO: the specification says it lasts until you choose "System"; the code sets 1 year]. | `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.                         |
| `mm_locale`                                                                                 | Remembers the language you choose on the website. Value: the code of one of the active languages. It is only stored when you choose a language.                                                                                                                                   | 1 year                                                                                                       | `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.                         |
| `mm_currency`                                                                               | Remembers the currency you choose to see an approximate figure next to prices (you are always charged in euros). Value: the currency code (for example, `USD`) or `none` to see euros only. It is only stored when you choose it; going back to “Based on my browser” deletes it. | 1 year                                                                                                       | `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.                         |

The name of the session cookie depends on the authentication library (Better Auth) and the server configuration. [VERIFICAR TÉCNICO: exact name in production.]

**Scope.** Cookies are only sent to the account website (`backend.mardomingo.com`). Applications and the API do not use cookies: they connect with a token that the application itself stores. Preference cookies are also sent when you are not signed in, because the theme, the language and the currency must apply on every page.

**What they contain.** The value of `better-auth.session_token` is a random identifier that links your browser to your session. That is why we treat it as personal data, as explained in the privacy policy. Preference cookies only store one of the allowed options; they contain no personal data.

## 3. Third-party cookies

**Cloudflare Turnstile.** The registration page uses Turnstile, a system that checks that a person, and not a program, is submitting the form. [PENDIENTE ABOGADO: confirm whether Turnstile sets its own cookies on that page. If it does, they must be named and described here.]

We do not use analytics, advertising, tracking or third-party social network cookies.

## 4. Consent

The cookies in this document are strictly necessary or are used for a preference you choose. That is why the website does not show a cookie consent notice.

[PENDIENTE ABOGADO: confirm that no consent is needed for any of these cookies (art. 22.2 of the Spanish Information Society Services Act), after reviewing Turnstile and any later change.]

## 5. How to manage them

You can delete or block cookies from your browser settings. Bear in mind that:

- if you delete `better-auth.session_token`, you will be signed out of the website;
- if you delete `mdm_theme`, the website will go back to the system theme;
- if you delete `mm_locale`, the website will choose the language automatically again;
- if you delete `mm_currency`, the approximate figure will go back to the currency your browser indicates;
- if you block technical cookies, you may not be able to sign in or use the dashboard.

To change the theme or reduce transparency and motion, use the selector on the website itself, which also works without JavaScript. Each browser has its own cookie section in its settings; the vendor's help explains how to delete them.

If you sign out from the dashboard, or revoke a session from another device, the cookie for that session stops being valid the next time it is used.

## 6. Frequently asked questions

**Why is there no cookie notice?** Because the website only uses strictly necessary cookies or preferences that you choose. See section 4 for the basis of this decision.

**What happens if I delete my browser cookies?** You will be signed out and the website will go back to its defaults: system theme, automatic language and currency, and normal effects. Your account and balance are not affected.

**Can I use the website without cookies?** You cannot sign in or use the dashboard. You can view the public pages, such as the home page or the terms.

**What about the desktop applications?** They do not use these cookies. They connect with the session token explained in section 2.

## 7. Changes to this policy

If we change this policy, the new version will state whether it requires your acceptance or is for information only. We will tell you as set out in the privacy policy.

[PENDIENTE ABOGADO: whether this policy requires acceptance. Registration does not ask you to accept the cookie policy (H-31), so a version that required acceptance would leave every account pending.]

## 8. More information

For how we process your personal data, see the privacy policy. If you have any questions, write to soporte@mardomingo.com.

Controller: [NOMBRE DEL TITULAR], tax ID [NIF], [DOMICILIO].
