# Security and privacy requirements

Use a risk-based [OWASP MASVS](https://mas.owasp.org/MASVS/03-Using_the_MASVS/) checklist and backend authorization tests. Security and regulatory readiness require evidence; do not claim absolute security or automatic compliance.

## Authorization

| Actor | Allowed access |
|---|---|
| Visitor | Published public data; local saves; no privileged writes |
| Owner/tourism desk | Own authorized drafts, uploads and submissions; no self-approval |
| Admin | Moderation and authorized management; audited privileged actions |

- Enforce permissions on the server/database for every request. Hidden UI is not authorization.
- Enable RLS with least-privilege grants across exposed tables and storage. Review SELECT/INSERT/UPDATE/DELETE, joins, views, RPCs and parent-child ownership.
- Include places, routes, legs, prices, offers, photos, profiles and reports; add revision/audit tables where necessary.
- Keep public profiles separate from emails, account metadata, reports and moderation notes.
- Store roles in trusted server-managed data. Never authorize from user-editable metadata.
- Ship only public/publishable client credentials; never embed secret/service-role keys in the app, OTA bundle or repository.
- Privileged functions verify caller identity, authorization and request validity before using elevated access.
- Minimize SECURITY DEFINER functions; fix search_path, restrict EXECUTE and test with real user roles.

These requirements follow [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Threat controls

| Threat | Required control |
|---|---|
| Another owner’s data accessed | Ownership checks, RLS and negative cross-account tests |
| Role/status tampering | Allowlisted fields; server-controlled transitions and role assignment |
| Misleading route edits | Reviewed revisions; last published version remains public until approval |
| Malicious or oversized uploads | Quarantine; byte-signature/type/size/dimension limits; safe image re-encoding |
| Spam and cost exhaustion | Durable server-side limits, quotas, bounded queries, pagination and reporting |
| Retry/replay/conflicting edits | Idempotency, version checks, transactions and moderation audit trail |

## Mobile and backend hardening

- Supabase Auth; verified ownership accounts; server-enforced admin MFA; recovery and session-revocation procedures.
- SecureStore-backed sessions with explicit handling of storage failures, refresh, logout and reinstall behavior; never silently fall back to plaintext.
- Keep tokens, private drafts and personal data out of shared caches, crash reports and logs.
- Use TLS, platform secure defaults, allowlisted auth redirects and validated deep links; never disable certificate validation.
- Apply server-side Zod validation and database constraints; parameterize SQL; cap text, coordinates, files and batch sizes.
- Enforce write quotas on every exposed path, including direct PostgREST/storage access.
- Store pending uploads privately; authorize object paths and signed access. Publish only approved, sanitized derivatives.
- Strip EXIF location metadata; collect upload permission/rights confirmation. Do not publish reviewer notes or owner contact details without an explicit purpose.
- Define API response headers; apply CSP/CSRF controls where a web surface exists. Do not misapply browser-only protections as native security.
- Protect CI/release credentials; scan secrets/dependencies; review native and OTA changes.

## Philippine privacy requirements

Use current [RA 10173](https://privacy.gov.ph/DATA-PRIVACY-ACT/) and [NPC rights guidance](https://privacy.gov.ph/data-subject-rights/) to document purposes, lawful bases, proportionality, notices and accountable roles.

- Request foreground location only when needed; support denial. No background tracking or stored movement history in the MVP.
- Minimize personal fields; separate optional marketing/analytics choices from essential service processing. Never upload saved-trip history by default.
- Provide access, correction, export and account-deletion workflows, with identity checks and documented exceptions.
- Set retention/deletion schedules for accounts, drafts, reports, logs, uploads and backups.
- Document processors, cross-border hosting, access controls and incident response.
- Check applicable NPC registration, DPO and breach-notification duties before launch; identify unresolved obligations explicitly.
