# Privacy, media and operational evidence

Proposal D32 verifies [Phase 6 controls](../06-security.md) with synthetic subjects/content. The developer runs checks; a named release reviewer and controller/DPO assess evidence in their respective areas. No real customer exports, regulatory filings or incident notifications belong in tests.

| ID | Required evidence |
| --- | --- |
| S01 Collection boundaries | Before Near me, no location permission/request. After denial, manual area works. On reconnect, no saved-ID bulk upload; explicit update check sends only selected IDs without account authorization. Inspect request/log/crash output for coordinates, bodies, tokens and signed URLs. |
| S02 Local secrets/backups | Verify cipher_version plus unreadability of native database/WAL without its key. Inspect SecureStore limits, interrupted writes, locked device, account switch, reinstall and actual backup/transfer restore. Neither private files nor the public saved list should appear in backups. |
| S03 Media lifecycle | Inspect picker/resize/preview/upload caches before/after cancellation, background and crash/restart. No durable plaintext cache or orphaned encrypted staging/key. Confirm re-encoded outputs contain no EXIF/GPS; oversized/animated/malformed inputs fail without worker exhaustion. Never delete the original library asset. |
| S04 Rights authorization | Requester/other subject/moderator/admin matrix; privacy intake cannot directly export/delete. Fresh-session 15-minute boundary and MFA checked server-side; a refreshed old session is insufficient. Wrong-account export, arbitrary path and public object reads fail; real signed links expire after five minutes. |
| S05 Erasure/retention | Interrupt each approved job effect, replay leases and cancel before processing. Account writes freeze; revoked sessions fail; object/Auth failures keep the case processing. Verify scoped redaction, last-admin succession, notice/consent records, expiry/holds and no cascade into independently lawful public facts. |
| S06 Restore/incident | Restore a backup predating an erasure and apply the independent ledger before exposing traffic; reconcile pending effects and Storage, revoke restored sessions. Run the synthetic incident drill with discovery clock, scope, containment and notification decision evidence. |

## Time, cleanup and hosted limits

Use fixed application clocks for retention jobs: test just-before/at/after each [schedule](../security/retention.md) cutoff, daily batch bounds, notification windows and hold review. This does not prove real processor backup/log expiry. Require configuration/export/restore evidence from the selected hosted plan in Phase 8.

For upload capability expiry, verify the provider's actual two-hour token and up-to-24-hour TUS resource behavior, including the proposed 26-hour-plus-one-minute reservation horizon. Use real elapsed staging time for that integration gate; clock injection covers only application decisions. Track orphan objects and concurrent ticket retries until cleanup is confirmed.

Exports must omit passwords/tokens, other subjects and unrelated reviewer notes, contain eligible structured records and expire within 24 hours. Completion notices distinguish live-system removal, scoped holds and delayed backup expiry. Test nonaccount/representative intake through a controlled channel without unnecessary identity-document collection.

Inspect distributable binaries for test endpoints, privileged credentials, debug logging and excessive manifest permissions. Scan dependencies/secrets and review provenance of native plugins/build steps. Keep evidence redacted and access-restricted; a clean scanner report does not prove all threats are addressed.

Launch requires passing S01–S06, relevant B/N cases, approved legal/operator facts and reviewed operational evidence. Open high-risk findings require remediation and recheck; missing checks cannot be marked accepted merely because the pilot is small.
