# Transactions, retries and quotas

All client RPCs are POST/VOLATILE because request budgets persist. Each request runs in a database transaction; constraints/errors can roll it back. [PostgREST](https://docs.postgrest.org/en/stable/references/transactions.html).

## Transaction sequence

1. Apply cheap type/body bounds, verify live caller/session and required role; derive actor from JWT context.
2. Lock and charge durable attempt budgets. Return typed denial without raising an exception when the cap is reached.
3. Inside a business subtransaction, authorize the target; lock its place, workflow and authority rows in a consistent order. Concurrent revocation/publication must serialize on the same place lock.
4. Resolve idempotency before comparing expected versions. Reject payload mismatch; otherwise return the original authorized receipt without applying changes again.
5. Check expected version/status/base pointer, resource quotas and invariants; mutate rows, append audit and record receipt atomically.
6. On expected business failure, roll back that subtransaction and return the error envelope, committing only the attempt count. Unexpected database failures can roll back the whole request; body/time/connection limits remain necessary.

This separates abuse attempt counters from successful-operation/resource quotas, refining Phase 3's rollback wording. Do not catch a constraint failure and then commit partial business writes. Configure bounded statement/lock timeouts; return retryable `UNAVAILABLE` for lock/deadlock failures without exposing SQL internals.

## Idempotency and conflicts

Scope receipts by actor, operation and idempotencyKey; hash canonical parsed inputs including issuedAt. Freeze key/time/payload in the local outbox. Serialize concurrent identical requests with the unique receipt key and a transaction lock. Successful replays do not consume another resource quota; attempt quotas still apply. Recheck current authorization before returning a receipt.

Retain receipts 30 days. Accept new requests issued within the previous seven days, allowing five minutes of future clock skew; missing older receipts return `REQUEST_EXPIRED`. Expired queued work needs user review before a fresh key. Receipts return original IDs/versions; fetch current state rather than overwriting it with a stale replay result.

Draft CAS uses editVersion; review uses submitted/pending status and the publication pointer; profile uses exact updatedAt. Conflicts return current version metadata only to authorized callers. Never silently rebase or merge published facts. Retry transient network/503 failures at most five times with jittered 1/2/4/8/16-second backoff; honor longer Retry-After. Pause on 401/403/409/422, or after exhaustion.

## Provisional limits

Fixed UTC windows; enforce inside every RPC, including direct calls. All public reads share the global budget; authenticated requests also have actor budgets. These caps protect cost, not availability under deliberate exhaustion; tune in Phase 8.

| Scope | Limit |
| --- | --- |
| Public reads, global | 600/minute and 10,000/day; includes photo authorization. |
| Private reads, per actor | 120/minute; global 10,000/day. |
| All client mutations, per actor | 60/minute, 500/day, counting expected failures/replays. |
| Creates/claims/submissions/reports, per actor | 5 new places/day; 10 claims/day; 20 submissions/day; 20 reports/day. |
| Stored drafts, per actor | 50; each draft body ≤512 KiB; one open revision/place. |
| Uploads, per actor/global | 10 new reservations/day/actor, 100/day global; ≤3 live reservations/actor. |

Use atomic conditional counter updates, not read-then-write counters or process memory. Full upload-byte reservation follows [uploads](uploads.md). Duplicate success counts once against operation quotas. All private/global worker endpoints have service authentication and bounded batches; arbitrary client-supplied operation names cannot select quota buckets.
