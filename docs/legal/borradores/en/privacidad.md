> DRAFT: NOT IN FORCE. Pending legal review (Historias.md §12, decision 4). Not published and not shown to users. Translation of the Spanish draft in `../privacidad.md`; the Spanish text is the binding one.

# Cuenta Mardomingo Privacy Policy

Draft version: 0.1 (translated on 2026-12-24). Key `privacy`. Route: `/privacidad`.

## 1. Data controller

- Controller: [NOMBRE DEL TITULAR], self-employed, tax ID [NIF].
- Registered address: [DOMICILIO].
- Contact for any privacy matter: soporte@mardomingo.com.

## 2. Services covered

Cuenta Mardomingo offers an account and a balance shared by the applications of the platform. This policy covers all of them. Today they are:

- **Secretario AI**: desktop application for Windows. It sends audio and text to the platform to be transcribed or processed with AI, and stores its synchronised data in your account.

## 3. Data we process

**3.1. Account data.** Email address; its normalised form (lower case, without the "+tag" suffix and, on Gmail, without dots), used to prevent any welcome balance (none is currently granted) from being granted twice; password, stored only as a hash, which does not allow it to be recovered; verification status; creation and last activity dates.

**3.2. Legal acceptances.** Version and date of each document you accept, including the age declaration and, for each purchase, the waiver of the right of withdrawal. Also the IP address from which you accept.

**3.3. Security and sessions.** The IP address you registered from, to limit the number of sign-ups per IP. For each session: application, device name, application version, dates and approximate IP. The IP shown in the dashboard is approximate: IPv4 truncated to /24 and IPv6 to /48 [VERIFICAR TÉCNICO: whether the IP stored in the database is already truncated or is the full one]. To limit sign-in attempts we keep the client IP for a short period and a counter of failed attempts per email, stored with a hash of the email and not with the email in clear text.

**3.4. Balance.** Credits, batches with their expiry, holds, debt, transactions, adjustments with their reason and the application that caused each usage.

**3.5. Use of AI (metadata only).** Application, operation, provider and model used, tokens, seconds of audio, cost, status, error code, idempotency key and whether the provider flagged the request for moderation.

**3.6. Purchases, tax details and invoices.** Pack bought, amount, VAT, country and payment reference. Tax details are optional: type (individual or business), name or company name, NIF, NIE, CIF or VAT number, address, postcode, city and country. We only need them to issue a full invoice. Issued invoices are kept in the account.

**3.7. Synchronised data of each application.** What the application stores in your account so it can be used on any device: custom replacements, quick texts, prompts and usage preferences. **You write this content** and it is kept until you change it or delete your account.

**3.8. Activity per application.** The application you registered with, first sign-in to each application and first AI operation. We use it for statistics.

**3.9. Support.** The emails you send us.

**3.10. Cookies.** Those described in the cookie policy.

## 4. Content of AI operations

We do not store the audio, texts, prompts, variables, images or results of AI operations. Nor do we store them in technical logs or in temporary files beyond the life of each request. Audio is processed in memory or in a temporary file that is deleted when processing ends, also if there is an error or a cancellation.

AI providers do receive that content in order to process it (section 7). The synchronised data in section 3.7 is stored in your account.

## 5. Purposes and legal bases

| Purpose                                                                                                        | Legal basis                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Creating and verifying the account, and providing the service                                                  | Performance of the contract (art. 6.1.b GDPR)                                                                                                                           |
| Processing AI operations, charging for usage, managing the balance and synchronising your data between devices | Performance of the contract                                                                                                                                             |
| Sending service emails: verification, security, balance, expiry, legal changes and inactivity                  | Performance of the contract                                                                                                                                             |
| Issuing invoices and keeping accounts                                                                          | Legal obligation (art. 6.1.c GDPR)                                                                                                                                      |
| Preventing abuse: limit of sign-ups per IP, email normalisation, daily cap and temporary blocking of access    | Legitimate interest (art. 6.1.f GDPR). [PENDIENTE ABOGADO: balancing test of the legitimate interest for the registration IP and for the normalised form of the email.] |
| Usage statistics and sign-up funnel per application                                                            | Legitimate interest. [PENDIENTE ABOGADO: legal basis for per-user statistics, not only aggregated ones.]                                                                |
| Handling the exercise of rights and complaints                                                                 | Legal obligation                                                                                                                                                        |

We do not send advertising. The platform's emails are service emails.

## 6. Retention periods

- **Unverified accounts:** deleted after 7 days.
- **Inactive accounts without real purchases:** warning after 3 years without activity; deletion 30 days later if there is no activity.
- **Expired sessions:** deleted 30 days after expiry.
- **Account data, profile, tax details and synchronised data:** while the account exists. When it is deleted, they are removed (section 9).
- **Registration and legal acceptance IP addresses:** while the account exists and afterwards for the applicable limitation period. [PENDIENTE ABOGADO: limitation period applicable to proof of consent. The specification does not set a number.]
- **Metadata of AI operations:** 24 months. After that they are anonymised and remain only as aggregated data. [PENDIENTE ABOGADO: validate the 24-month period.]
- **Balance transactions, payments and invoices:** the statutory commercial and tax period, approximately 6 years. When the account is deleted they are left without personal data and with an opaque identifier. [PENDIENTE ABOGADO y gestoría: confirm the period.]
- **Hash of the email for the welcome balance:** it only exists if a welcome balance is granted (none is currently granted, so it is not created); if one were granted, it would also be kept after the account is deleted, so that it is not granted twice. [PENDIENTE ABOGADO: legal basis and period for this retention, which the specification leaves without limit.]
- **Audit records of administrator actions:** [PENDIENTE ABOGADO: period; the specification does not set it.]
- **IP addresses and sign-in attempt counters:** [PENDIENTE ABOGADO: period; the specification only describes them as short-lived.]
- **Technical logs:** in the initial version they go to the server's standard output and are kept by Docker's log rotation. [PENDIENTE ABOGADO: period. The specification sets 30 days for a logging system that does not exist yet and sets no period for the current rotation.]
- **Backups:** 30 days. Deleted data disappears from backups after 30 days.

## 7. Recipients and processors

These providers process data on our behalf in order to provide the service:

- **Mistral AI:** audio transcription. Processing in the EU.
- **OpenRouter** and the model providers it routes each request to: text, image and backup audio. They process data outside the EU (section 8). The platform configures each request so that OpenRouter only uses providers that do not collect data (`data_collection: deny`). This reduces the risk, but does not replace the safeguards in section 8.
- **Resend:** sending service emails.
- **Cloudflare:** captcha verification (Turnstile) at registration.
- **Backblaze:** backups, in the EU region.
- **[NOMBRE DEL PROVEEDOR DE ALOJAMIENTO]:** server and database, in the EU.

Before the public launch we will sign or accept a data processing agreement with each provider.

When a payment or invoicing provider comes into service, it will be added here. [PENDIENTE ABOGADO: in the real payments phase, payment gateway and invoicing provider.]

We may disclose data to authorities and courts when the law requires it.

## 8. International transfers

OpenRouter and its model providers process data outside the European Union when processing text, image and backup audio requests.

[PENDIENTE ABOGADO: legal basis for transfers to OpenRouter and its providers (for example, standard contractual clauses or another safeguard under Chapter V of the GDPR), and whether the specific countries must be stated.]

[PENDIENTE ABOGADO: confirm whether Resend and Cloudflare process data outside the EU and, if so, the basis for those transfers.]

## 9. Your rights

You can request access, rectification, erasure, restriction, objection and portability of your data. From your dashboard you can download your data in JSON and delete your account. For any other request, write to soporte@mardomingo.com. We will reply within the period set by law.

You can lodge a complaint with the Spanish Data Protection Agency (aepd.es).

**When you delete your account** we remove your personal data from the account, the profile, the tax details and the synchronised data of all applications. Balance transactions and payments are kept without personal data. Issued invoices are kept in full for the statutory period, because the law requires it. Registration and acceptance IP addresses follow the period in section 6.

## 10. Security

- Encrypted connection (HTTPS) and session cookies with the `Secure`, `HttpOnly` and `SameSite=Lax` attributes.
- Passwords stored only as hashes.
- Provider keys outside the code, in server environment variables, with separate keys for testing and production.
- Technical logs contain no content and no request bodies.
- Protection against form submissions from other websites.

## 11. Minors

Only people who meet the minimum age set in the terms of use may use the service.

## 12. Changes to this policy

If we change this policy, the new version will state whether it requires your acceptance or is for information only. In the second case we will tell you by email and in your dashboard. If it requires acceptance, you must accept it in order to use AI operations and synchronisation.
