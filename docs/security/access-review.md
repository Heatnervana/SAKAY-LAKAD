# Access, sessions and backend review

Proposal D31 refines the [access matrix](../database/access-policies.md). C means contributor authority, M moderator/admin with MFA, S the subject, and A an MFA-verified admin. All private access requires a live matching user/session.

## Authorization review

| Boundary | Required enforcement |
| --- | --- |
| Public reads | Explicit current-publication projection, even when a caller can see drafts; no account/evidence/original-photo fields. |
| Private content | Exact same-place/revision references; active membership or eligible intake. An author ID alone grants nothing after revocation. |
| Privacy requests | S/A only; ordinary moderators cannot browse cases, evidence or exports. Public status responses omit internal scope and verification data. |
| Direct tables/views | RLS everywhere, no direct client writes; unexposed schemas and invoker views. Audit default grants, GraphQL/Realtime exposure and helper EXECUTE. |
| RPCs | Repeat nested validation, authority, quotas and version checks; no client-controlled actor or SQL identifiers. Reviewed definer functions use empty search_path and qualified objects. |
| Publication | Lock place/authority/workflow consistently; approved claim, current base and independent reviewer; explicit relisting. |
| Service workers | Separate deployment secrets, bounded job IDs/leases, no arbitrary path/URL/SQL input; elevated actions only after verified authorization. |

Storage direct reads are denied as well as writes; all client downloads use controlled signing. This closes a bypass of API authorization/attempt budgets. Issued URLs can still be replayed within their lifetime; provider egress limits remain necessary.

Test anon, contributor, unrelated contributor, revoked member, moderator without MFA and admin against every boundary. Include races where revocation/deletion overlaps publication/signing. Signing authorization is short-lived; issued URLs remain capabilities until expiry.

Deletion processing freezes business writes through a shared server predicate before session revocation. Serialize the freeze with existing user/authority/place locks; privacy workers alone may complete approved effects.

## Authentication

Use the planned email/password flow with confirmed-email contributor access. Proposed password minimum: 12 characters; permit password managers/paste and configure Auth-side brute-force/resend limits. Validate the selected provider's supported maximum/byte behavior; never truncate credentials. Review compromised-password checks and their plan availability before launch. [Supabase password security](https://supabase.com/docs/guides/auth/password-security).

Require TOTP MFA for all moderator/admin operations in both RPC and policy predicates. UI gating is supplementary; trusted roles are read from current server rows, not editable metadata. [Supabase MFA enforcement](https://supabase.com/docs/guides/auth/auth-mfa).

Verify JWT issuer/audience/signature/expiry and correlate session_id with the authenticated user and existing Auth session. Revocation must deny subsequent private requests even while an access token has time remaining. Session-row existence alone does not prove configured inactivity/lifetime limits have elapsed correctly; test those separately. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions).

Fresh sign-in for sensitive rights actions means a server-verified session created within 15 minutes, plus MFA for privileged accounts. Refreshing a token cannot reset this age. Identity confirmation must bind the action and subject; never accept a client-supplied verification timestamp.

Online logout revokes the selected session and clears local secrets; account deletion/compromise revokes all sessions. Offline logout clears local data but cannot promise server revocation: explain that limit and offer online session revocation later. MFA recovery requires documented independent identity verification; never remove a factor solely on an email claim. Bootstrap/recover the last admin through an audited operator procedure, not a public role-grant endpoint.

Keep ordinary requests free of service credentials. CI and operator accounts require MFA, least privilege and secret rotation procedures; never copy production personal data into development fixtures.
