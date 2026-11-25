# Database, API and security cases

Proposal D32. Run against disposable local Supabase, then repeat provider-dependent cases in isolated staging. Setup may use elevated credentials; assertions use actual caller privileges. SQL role/claim simulation tests policies, while HTTP tests use real Auth-issued tokens to test authentication itself.

## Case matrix

| ID | Required negative and positive evidence |
| --- | --- |
| B01 Grants/RLS | Exercise every table, view, RPC/helper and Storage path as anon, owner, unrelated owner, desk, revoked member, moderator without MFA, moderator/admin with MFA and service worker. Check direct writes/reads, schema exposure, GraphQL/Realtime paths and private join leakage. |
| B02 Authority | Forged metadata/actor/status, inactive intake, self-review and wrong-place children fail. Approved management works; deleting/revoked subjects cannot write. Privacy cases/consents remain S/A, never ordinary M. |
| B03 Integrity | Composite FK mismatches, duplicate/open revisions, skipped leg order and nonready media fail. Inject a publication failure: pointer, workflow, content and audit remain consistent; previous publication stays visible. |
| B04 Read boundary | Hidden/nonexistent IDs are indistinguishable; never-public routes have no public tombstones. Test query/cursor/bbox bounds, filter changes, stable pagination and response field allowlists; snapshot reads cannot mix revisions during concurrent publication. |
| B05 Replay/CAS | Concurrent identical keys produce one effect/receipt; changed payload returns KEY_REUSE. Stale version conflicts. Retry after commit-before-response returns authorized original IDs; replay after revocation fails. Test seven-day/five-minute issuedAt boundaries and expired receipts. |
| B06 Counters/races | Expected rejected writes still charge attempts but no business/resource effects. Parallel requests cannot exceed quota; public calls cannot choose buckets. Race publication, revoke, deletion freeze and membership changes using separate connections/barriers. |
| B07 Workflow | Pending/rejected content cannot be edited in place; stale publication base fails; explicit relisting works only with authority. Reports never alter published facts; privacy maintenance cannot be called as ordinary moderation. |
| B08 Sessions | Invalid/expired/foreign-project JWT, revoked session, mismatched subject and inadequate MFA fail even through direct RPCs. Token refresh does not reset fresh-sign-in age. Online/offline logout outcomes remain distinct. |
| B09 Storage | Direct client object reads/writes fail; signing rejects cross-place/path/URL/overwrite attempts. Verify approved public derivative versus private original access, five-minute read expiry and no new links after withdrawal. |
| B10 Media/jobs | Enforce 8 MiB/8 MP/4,096 limits, MIME/hash/frame checks and metadata stripping. Test lost acknowledgments, stale leases, three attempts, duplicate finalization, signing retry deadlines and reservation release only after cleanup. |
| B11 Compatibility | Current/prior supported clients work against migrated APIs; additive fields remain compatible. Upgrade real SQLite/snapshot fixtures; failure preserves originals, and unsupported versions block replacement with recovery. |

## Setup and measurement

Apply migrations from empty, then upgrade the previous released schema with populated synthetic records. Assert grants and behavior after both paths; do not edit applied migrations. Use pgTAP for relational/policy assertions and HTTP tests for Edge/direct-RPC validation parity. [Supabase testing](https://supabase.com/docs/guides/database/testing).

Before the first release, record prior-release comparisons as not applicable; still test successive migration fixtures.

Seed two owners, desk, reviewer, admin, revoked user, unrelated privacy subject, public/pending/withdrawn listings and known/unknown/free prices. Use deterministic DEMO IDs and separate namespaces per parallel run. Auth/MFA fixtures must never become production bypasses.

Control application clocks only in isolated tests; actual signed-token/TUS expiry requires real staging-duration evidence. A fabricated clock cannot validate provider behavior. Bound request load below the isolated project's agreed ceiling; never run abuse tests against production or shared public tiles. Assert typed denials and zero leakage, not raw provider error strings.
