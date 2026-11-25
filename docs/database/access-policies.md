# Per-operation access plan

Proposals D28/D31: expose bounded `api` RPCs; keep views in unexposed `app`, with `private` unexposed. Enable RLS everywhere; grant minimum underlying SELECT for invoker reads. Revoke default writes/EXECUTE. [Supabase API security](https://supabase.com/docs/guides/api/securing-your-api).

## Predicates

- **P:** revision equals a listed place's publication pointer; for an identity row, a current published parent/version exists.
- **C:** caller has active place membership, or active intake access to their never-published, unpublished place. Claims alone grant nothing. Revocation removes access, including to authored drafts.
- **M:** current server-managed moderator/admin role, authenticated identity and MFA `aal2`. Roles never come from editable metadata.
- **A:** M with the admin role.
- **S:** row's user/creator/subject/claimant/reporter equals `auth.uid()`; unauthenticated NULL never qualifies.

C/M/S require a live matching Auth session/user, including asset authorization. Existing signed URLs remain usable until expiry.

Use private SECURITY DEFINER policy helpers with a trusted owner, fixed empty search path and schema-qualified reads, avoiding RLS recursion. Grant only required EXECUTE; return caller-specific booleans without actor overrides. [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Client table permissions

These columns describe direct client SQL/Data API access, including users who hold moderator roles. `deny` means no grant and no permissive policy. Content child predicates resolve their exact parent revision, not merely a matching author.

| Tables | SELECT policy | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `app.places`, `place_revisions`, `routes`, `route_versions`, `route_legs`, `prices`, `offers`, `photos` | P or C or M | deny | deny | deny |
| `app.route_tombstones` | previously published identity | deny | deny | deny |
| `private.profiles` | S | deny | deny | deny |
| `private.user_roles`, `place_intakes`, `place_members`, `management_claims` | S or M | deny | deny | deny |
| `private.revision_workflows` | C or M | deny | deny | deny |
| `private.reports` | S or M | deny | deny | deny |
| `private.privacy_requests`, `privacy_consents` | S or A | deny | deny | deny |
| `private.media_assets` | C or M | deny | deny | deny |
| `private.moderation_notes`, `audit_events` | M | deny | deny | deny |
| `private.request_dedup`, `rate_buckets` | deny | deny | deny | deny |

## Controlled writes

Named RPCs perform create-place, save-draft, submit, claim/report/profile/privacy actions, moderation, withdrawal and cleanup. They verify caller/ownership, allowed fields, expected version, idempotency and durable quotas inside the transaction. Contributors cannot choose status, roles, reviewer or published pointers. Destructive cleanup belongs to narrowly granted maintenance operations.

Use SECURITY INVOKER for reads. Necessary privileged write functions can bypass table RLS, so their explicit checks are mandatory. Restrict EXECUTE per function, use `search_path=''`, qualify every relation, and test with real caller roles. [Function security](https://supabase.com/docs/guides/database/functions).

Use `security_invoker=true` views with explicit columns and reviewed joins; never `SELECT *`. Public views exclude all workflow, account, report and upload-original metadata. [View security](https://supabase.com/docs/guides/database/views).

## Storage

Keep originals/quarantine and derivatives in private buckets. Phase 6 denies direct client SELECT/INSERT/UPDATE/DELETE on `storage.objects`; reads use authorized signed URLs. Original authorization requires C/M and exact asset-path matching; public derivatives require a current approved photo. [Storage RLS](https://supabase.com/docs/guides/storage/security/access-control).

An upload endpoint authenticates, reserves durable quota and issues a path-bound signed upload for an immutable object key, with overwrite disabled. Workers validate/re-encode before marking assets ready. Signing/service access bypasses ordinary policies: enforce equivalent checks there. Phase 4 specifies limits and signed-URL expiry; withdrawal cannot instantly revoke already-issued URLs. Only reserved signed uploads/trusted workers write objects; cleanup deletes them. Never expose service credentials.
