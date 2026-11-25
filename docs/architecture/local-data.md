# Local data and synchronization

Proposed under D27/D31. Applies to AC04–AC07 in the [specification](../01-spec.md); [Phase 6](../06-security.md) defines retention/key requirements.

## Separate stores

| Store | Ownership and lifetime |
| --- | --- |
| Query cache | Memory only; public results scoped by environment/filter, private results additionally by account. Clear private queries on account change/logout. |
| Public SQLite | Versioned, complete route snapshots with origin, direction, legs, landmarks, prices/bases, summaries, source, revision, verification and sync dates. Device-local saves require no account. |
| Private SQLCipher database | One account/environment namespace for draft text and outbox; random encryption key in SecureStore. Never place secrets or private records in the public database. |
| SecureStore | Session secrets and private-store keys through a tested adapter; storage failure blocks persistence with a visible recovery action. |

Use built-in SQLCipher support with a native rebuild and runtime `cipher_version` verification; a `PRAGMA key` alone does not prove encryption. [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/#sqlcipher).

Keep private upload bytes out of persistent plaintext caches; bounded transient processing follows [media hardening](../security/media-hardening.md). Persist upload identifiers/offsets in encrypted drafts; require reselection after restart. Report completion only after server confirmation. Validate staging encryption, crash cleanup and size limits before enabling uploads.

## Save and read

Fetch and validate a complete published revision before opening a write transaction. Serialize database access through its adapter; use one connection for a transaction, including foreign-key setup. Keep network work outside transactions. This avoids Expo's documented async transaction interference and separate-connection caveats. [Transaction guidance](https://docs.expo.dev/versions/latest/sdk/sqlite/#executing-queries-within-an-async-transaction).

Commit the new snapshot and active revision together. Preserve the previous snapshot on cancellation, disk exhaustion, corruption or validation failure. Optional images have separate status. Saved views bypass network queries; show snapshot age and unknown values without substituting zeros.

Proposed limits: 100 saved routes, 20 MiB snapshot payload and 100 MiB public images; 50 private drafts/20 MiB including outbox. At capacity, pause additions and offer removal; never evict saved directions or unsent drafts silently. Evict optional images least-recently-used. On migration failure, retain the database and report the issue.

## Retry and reconciliation

Queue server changes only after explicit Save online, Send or Submit intent; local autosave does not enqueue writes. Store account, idempotency key, expected revision and visible status. Send on foreground/reconnection after validating session/authorization, preserving save-before-submit ordering. Retry transient failures with bounded backoff/server hints; pause on auth failure, rejection or conflict. Require explicit conflict resolution. Never auto-publish.

Offer explicit online checks for saved-route changes/closures/removal; never upload the saved-ID list automatically. Surface material changes before replacement. Connectivity does not establish route safety. Gate network/session refresh on known connectivity; offline startup sends no requests. Foreground retry suffices; do not promise background delivery.

## Sessions, logout and reinstall

SecureStore payloads can fail at platform limits; Android uninstall removes its data, while iOS Keychain data may survive reinstall. Test long JWTs, interrupted refresh and reinstall; do not treat uninstall as logout. [SecureStore limitations](https://docs.expo.dev/versions/latest/sdk/securestore/).

Serialize session writes using versioned, bounded records, a commit marker and incomplete-write cleanup; confirm size thresholds on target devices. Never fall back to plaintext. On first-install marker loss, clear app-owned session/key entries before enabling account features. Keep public offline access available on key failure.

Logout/account switching cancels private requests/sends and removes local private data/keys after warning about unsent drafts. Retain public saved routes unless removed. Offline logout cannot revoke server sessions. Account deletion follows the [rights workflow](../security/privacy-requests.md); local clearing does not prove remote deletion. Exclude all saved-route/private stores from cloud backup and device transfer; verify actual restores.
