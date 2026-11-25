# Sakay Lakad: Phase 4 backend

2026-11-17 · Proposal D29 in [decisions](decisions.md). Contracts only; no handlers, SQL functions or dependencies installed.

## Request boundary

Use three small Edge entry points: `public-v1` for discovery, `member-v1` for account/contributor actions and `moderation-v1` for moderators/admins. Each operation is POST JSON and maps to a named `api.<operation>_v1` RPC. Keep read views in unexposed `app`; expose RPCs only. This refines Phase 3's proposed exposure without changing table access predicates.

Validate requests with shared Zod schemas before calling Supabase under the caller's JWT. Verify user tokens with Supabase Auth; reject invalid supplied tokens instead of downgrading to anonymous. Publishable keys identify the project, not a user. Auth/session creation, recovery and logout use Supabase Auth SDK flows. [Auth headers](https://supabase.com/docs/guides/functions/auth-headers), [getUser](https://supabase.com/docs/reference/javascript/auth-getuser).

Database RPCs independently enforce nested shape/field allowlists, bounds, current authorization, quotas and concurrency. Calling them directly cannot bypass these checks. Use SECURITY INVOKER for public/private reads, with narrow quota helpers; controlled writes use reviewed SECURITY DEFINER functions. Never use service credentials for ordinary user queries. Reserve elevated clients for asset signing/processing and account-privacy fulfillment after authorization.

Private reads and mutations require a live matching `session_id` and user, checked through a private helper; contributor writes also require confirmed email. Sensitive admin actions require current trusted roles and MFA. Supabase documents checking `auth.sessions` when revoked JWTs must stop working before token expiry. [Session guidance](https://supabase.com/docs/guides/auth/sessions).

## Common contract

Conceptual interface; operation-specific fields are linked below:

```ts
interface Meta {
  requestId: string; // server-generated UUID
  serverTime: string; // UTC timestamp
  replayed: boolean;
}
interface ApiError {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  retryAfterSeconds?: number;
}
type Result<T> =
  | { ok: true; data: T; meta: Meta }
  | { ok: false; error: ApiError; meta: Meta };
```

Use 200 for completed reads/commands, 202 for accepted asynchronous work; both return resource IDs/status. Errors: 400 `BAD_REQUEST`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 409 `CONFLICT`/`KEY_REUSE`/`REQUEST_EXPIRED`, 413 `TOO_LARGE`, 422 `VALIDATION_FAILED`, 429 `RATE_LIMITED`, 503 `UNAVAILABLE`, 500 `INTERNAL`. Conceal inaccessible resource existence. Preserve provider transport errors behind the adapter; never render raw SQL/Auth messages.

Set JSON content type, `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`; return `Retry-After` with 429. Log only operation, request ID, status and redacted timing. Do not log coordinates, bodies, tokens or signed URLs. Any browser surface uses an explicit origin allowlist; CORS is not native authorization.

## Detailed contracts

- [Reads, response fields and pagination](backend/read-contracts.md).
- [Contributor, account and moderator commands](backend/write-contracts.md).
- [Zod and SQL validation requirements](backend/validation.md).
- [Fare/time/effort summaries and freshness](backend/summaries.md).
- [Transactions, idempotency and quotas](backend/transactions.md).
- [Upload reservation, sanitation and signing](backend/uploads.md).

[Phase 6](06-security.md) refines privacy-case permissions, media disposal, deletion freezes and dedicated rights workflows; apply those alongside these contracts.

Read RPCs that persist quota counts are VOLATILE and invoked with POST; GET/read-only transactions cannot perform those writes. Assemble public route snapshots in one SQL statement. [PostgREST transaction semantics](https://docs.postgrest.org/en/stable/references/transactions.html).

Before implementation completion, verify Edge/RPC validation parity, every direct-call bypass attempt, concurrent writes, revoked sessions and asset retries against local Supabase. Phase 7 formalizes the test matrix; this document does not claim those checks passed.
